import QtQuick
import Quickshell
import "src/compositor"
import "src/features/bar"

ShellRoot {
  id: root

  property int phase: 0

  function check(ok: bool, message: string): void {
    if (ok)
      return;
    console.error(message);
    Qt.exit(1);
  }
  function numbers(): string {
    return Array.from(workspaceRow.children).map(child => child.text).filter(text => text !== undefined).join(" ");
  }
  function step(): void {
    const app = hyprland.focusedWindow ? hyprland.focusedWindow.app_id : "";
    if (phase === 0 && hyprland.focusedOutput === "DP-5" && app === "bar-test-app") {
      phase = 1;
    } else if (phase === 1 && app === "next-app") {
      phase = 2;
      check(hyprland.focusedWindow.title === "é", "garbled title: " + hyprland.focusedWindow.title);
      check(numbers() === "1 2 3 4 5 mail", "wrong workspaces: " + numbers());
      check(!hyprland.focus("9"), "focused an unknown workspace");
      // Hyprland can bounce a request for the current workspace to the previous one.
      check(hyprland.focus("1"), "refused the current workspace");
      check(hyprland.focus("4") && hyprland.focus("4"), "refused a workspace");
    } else if (phase === 2 && hyprland.focusedOutput === "HDMI-A-5") {
      phase = 3;
      check(app === "", "focused app survived an empty workspace");
    } else if (phase === 3 && hyprland.workspaces.length === 0) {
      phase = 4;
      check(app === "" && hyprland.focusedOutput === "", "state survived disconnect");
    } else if (phase === 4 && app === "other-app") {
      check(numbers() === "2", "workspaces were not replaced: " + numbers());
      console.log("PASS: Hyprland socket lifecycle");
      Qt.quit();
    }
  }

  Hyprland {
    id: hyprland

    // One snapshot sets both properties; look at them once it is applied.
    onFocusedWindowChanged: Qt.callLater(root.step)
    onWorkspacesChanged: Qt.callLater(root.step)
  }
  Workspaces {
    id: workspaceRow

    service: hyprland
  }
}
