//@ pragma UseQApplication
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
import "bar/BarLogic.mjs" as Logic
import "bar"

ShellRoot {
  id: root

  // Screens with a bar, from the optional local.json output list.
  readonly property var barScreens: Quickshell.screens.filter(screen => Logic.showsBar(screen.name, root.outputs))
  property var outputs: null
  // Workspaces, focused window, and focused output of the running compositor.
  readonly property var service: (Compositor.name === "hyprland" ? hyprland : niri).createObject(root)

  Component {
    id: hyprland

    Hyprland {
    }
  }
  Component {
    id: niri

    Niri {
    }
  }
  AgentUsage {
    id: agents
  }

  // Optional, untracked per-machine output list; see README.
  FileView {
    blockLoading: true
    path: Quickshell.shellPath("local.json")
    printErrors: false
    watchChanges: true

    onFileChanged: reload()
    onLoadFailed: root.outputs = null
    onLoaded: {
      try {
        root.outputs = Logic.configuredOutputs(text());
      } catch (error) {
        console.warn("Ignoring local.json:", error.message);
        root.outputs = null;
      }
    }
  }
  // qs -c bilskirnir ipc call popup toggle <name>: open or close a bar popup,
  // centred on the focused output, e.g. from a compositor key binding.
  IpcHandler {
    function close(): void {
      Popups.close();
    }
    function toggle(name: string): string {
      if (!Popups.names.includes(name))
        return "unknown popup: " + name;
      const output = Logic.popupOutput(root.service.focusedOutput, Popups.outputsFor(name));
      if (!output)
        return "no output for popup: " + name;
      Popups.toggle(output, name, true);
      return "";
    }

    target: "popup"
  }
  Variants {
    model: root.barScreens

    Bar {
      agentUsage: agents
      service: root.service
    }
  }
  // Outputs without a bar still get the key-binding popups, so they follow focus.
  Variants {
    model: Quickshell.screens.filter(screen => !Logic.showsBar(screen.name, root.outputs))

    PopupLayer {
      id: keyLayer

      required property var modelData

      bar: false
      output: modelData.name
      screen: modelData

      Launcher {
        output: keyLayer.modelData.name
      }
      WallpaperMenu {
        output: keyLayer.modelData.name
      }
    }
  }
}
