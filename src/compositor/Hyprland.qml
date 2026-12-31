import QtQuick
import Quickshell
import Quickshell.Io
import "../../generated/compositor/Compositor.mjs" as CompositorLogic
import "../../generated/compositor/Hyprland.mjs" as HyprlandLogic

// Not Quickshell.Hyprland: 0.3.2 mixes up workspaces that have a default_name.
Scope {
  id: root

  property bool busy: false
  property int dispatched: 0
  // Dispatches waiting for the next request.
  property var dispatches: []
  readonly property string focusedOutput: CompositorLogic.focusedOutput(workspaces)
  property var focusedWindow: null
  property var replies: []
  property int retryDelay: 1000
  readonly property string signature: Quickshell.env("HYPRLAND_INSTANCE_SIGNATURE") || ""
  readonly property string socketDir: signature ? Quickshell.env("XDG_RUNTIME_DIR") + "/hypr/" + signature : ""
  // State changed since the request under way was sent.
  property bool stale: false
  // The workspace a dispatch is focusing, until a snapshot shows the result.
  property string target: ""
  property var workspaces: []

  function apply(state) {
    // A reply can outlive the event stream that keeps it current.
    if (!events.connected)
      return;
    // Unchanged state keeps its object: a new list rebuilds the bar's buttons.
    if (JSON.stringify(state.workspaces) !== JSON.stringify(workspaces))
      workspaces = state.workspaces;
    if (JSON.stringify(state.focusedWindow) !== JSON.stringify(focusedWindow))
      focusedWindow = state.focusedWindow;
  }
  function focus(id) {
    const workspace = workspaces.find(workspace => workspace.id === id);
    if (!events.connected || !workspace)
      return false;
    // With binds:workspace_back_and_forth, focusing it again would leave it.
    if (target ? id !== target : !workspace.is_focused) {
      target = id;
      dispatches = dispatches.concat([HyprlandLogic.hyprlandFocus(id)]);
      request();
    }
    return true;
  }
  function receive(reply) {
    replies.push(reply);
    if (replies.length < dispatched + HyprlandLogic.hyprlandSnapshotSize)
      return;
    for (const result of replies.slice(0, dispatched)) {
      if (result !== "ok")
        console.warn("Hyprland action failed: " + result);
    }
    try {
      apply(HyprlandLogic.hyprlandState(replies.slice(dispatched)));
      retryDelay = 1000;
    } catch (error) {
      console.warn("Invalid Hyprland reply: " + error);
      scheduleReconnect();
    }
    if (dispatches.length === 0)
      target = "";
    requests.connected = false;
  }
  function reconnect() {
    if (!socketDir)
      return;
    if (events.connected)
      request();
    else
      events.connected = true;
  }
  // Hyprland answers one request per connection, so requests take turns.
  function request() {
    if (busy) {
      stale = true;
      return;
    }
    busy = true;
    stale = false;
    requests.connected = true;
  }
  function scheduleReconnect() {
    if (socketDir && !retry.running)
      retry.start();
  }

  Component.onCompleted: root.reconnect()

  Socket {
    id: events

    path: root.socketDir + "/.socket2.sock"

    parser: SplitParser {
      onRead: data => {
        if (HyprlandLogic.hyprlandChanged(data))
          root.request();
      }
    }

    onConnectionStateChanged: {
      if (connected) {
        root.request();
      } else {
        root.dispatches = [];
        root.focusedWindow = null;
        root.target = "";
        root.workspaces = [];
        root.scheduleReconnect();
      }
    }
    onError: root.scheduleReconnect()
  }
  Socket {
    id: requests

    path: root.socketDir + "/.socket.sock"

    parser: SplitParser {
      splitMarker: HyprlandLogic.hyprlandDelimiter

      onRead: data => root.receive(data)
    }

    onConnectionStateChanged: {
      if (connected) {
        root.replies = [];
        root.dispatched = root.dispatches.length;
        write(HyprlandLogic.hyprlandRequest(root.dispatches));
        flush();
        root.dispatches = [];
        return;
      }
      root.busy = false;
      if (root.replies.length < root.dispatched + HyprlandLogic.hyprlandSnapshotSize)
        root.scheduleReconnect();
      else if (root.stale)
        Qt.callLater(root.request);
    }
    onError: {
      if (!connected)
        root.busy = false;
      root.scheduleReconnect();
    }
  }
  Timer {
    id: retry

    interval: root.retryDelay

    onTriggered: {
      root.retryDelay = Math.min(root.retryDelay * 2, 30000);
      root.reconnect();
    }
  }
}
