//@ pragma UseQApplication
import QtQuick
import Quickshell
// The test runner copies this fixture beside the production modules.
import "src/features/power"
import "src/ui/popup"

ShellRoot {
  id: shell

  property var commands: []

  function expect(command: string): void {
    const ran = shell.commands.map(entry => entry.join(" "));
    if (ran.length !== 1 || ran[0] !== command)
      throw new Error("expected " + command + ", ran " + JSON.stringify(ran));
    if (menu.visible)
      throw new Error("running an action closes the menu");
    shell.commands = [];
  }
  function open(): void {
    power.clicked(Qt.LeftButton);
    if (!menu.visible || !menu.activeFocus || menu.current !== 0 || menu.armed !== "")
      throw new Error("power button opens a fresh, focused menu");
  }

  Component.onCompleted: Qt.callLater(() => {
    try {
      if (!Popups.names.includes("power"))
        throw new Error("power menu declares its popup name");
      open();
      power.clicked(Qt.RightButton);
      if (!menu.visible)
        throw new Error("only left click toggles the menu");
      power.clicked(Qt.LeftButton);
      if (menu.visible)
        throw new Error("power button closes the menu");

      open();
      menu.activate(0, true);
      expect("swaylock -f");

      open();
      menu.activate(2, false);
      expect(Quickshell.env("LOGOUT"));

      open();
      menu.activate(3, false);
      if (shell.commands.length !== 0 || menu.armed !== "reboot" || !menu.visible)
        throw new Error("restart waits for confirmation");
      menu.move(1);
      if (menu.armed !== "" || menu.current !== 4)
        throw new Error("moving disarms");
      menu.activate(4, false);
      menu.activate(4, false);
      expect("systemctl poweroff");

      open();
      menu.move(-1);
      if (menu.current !== 4)
        throw new Error("selection wraps");
      menu.activate(3, true);
      menu.activate(3, false);
      if (shell.commands.length !== 0 || menu.armed !== "reboot")
        throw new Error("confirming needs the same action");
      menu.activate(3, false);
      expect("systemctl reboot");

      open();
      menu.activate(3, true);
      menu.activate(3, true);
      expect("systemctl reboot --firmware-setup");

      open();
      menu.activate(3, false);
      Popups.close();
      open();
      console.log("PASS: power menu");
      Qt.quit();
    } catch (error) {
      console.error(error);
      Qt.exit(1);
    }
  })

  FloatingWindow {
    implicitHeight: 400
    implicitWidth: 640

    PowerButton {
      id: power

      output: "TEST-1"
      x: 580
    }
    PowerPopup {
      id: menu

      anchorItem: power
      execute: command => shell.commands = shell.commands.concat([command])
      output: "TEST-1"
    }
  }
}
