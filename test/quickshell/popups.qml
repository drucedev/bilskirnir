//@ pragma UseQApplication
import QtQuick
import Quickshell
// The test runner copies this fixture beside the production modules.
import "bar" as Bar

ShellRoot {
  Component.onCompleted: Qt.callLater(() => {
    try {
      if (!Bar.Popups.names.includes("test") || Bar.Popups.names.length !== 1)
        throw new Error("cards declare their name once: " + Bar.Popups.names);
      Bar.Popups.declare("test", "TEST-1");
      Bar.Popups.declare("test", "OTHER-1");
      if (Bar.Popups.names.length !== 1)
        throw new Error("declare is idempotent");
      if (Bar.Popups.outputsFor("test").join(",") !== "TEST-1,OTHER-1" || Bar.Popups.outputsFor("none").length !== 0)
        throw new Error("popups record the outputs that hold them: " + Bar.Popups.outputsFor("test"));
      if (card.visible)
        throw new Error("cards start closed");

      Bar.Popups.toggle("OTHER-1", "test", false);
      if (card.visible)
        throw new Error("a popup on another output stays hidden here");
      Bar.Popups.toggle("TEST-1", "test", false);
      if (!card.visible || !Bar.Popups.isOpen("TEST-1", "test") || Bar.Popups.isOpen("OTHER-1", "test"))
        throw new Error("toggle switches output");
      if (!entry.activeFocus)
        throw new Error("open card gives its content keyboard focus");
      // Button centre is x = 300 + 20; the card is 120 + 2 * 12 wide.
      if (card.x !== 320 - 72 || card.y !== 42)
        throw new Error("card centres under its button: " + card.x + "," + card.y);

      button.x = 590;
      Bar.Popups.toggle("TEST-1", "test", false);
      if (card.visible || Bar.Popups.name !== "" || Bar.Popups.output !== "")
        throw new Error("toggling the open popup closes it");
      Bar.Popups.toggle("TEST-1", "test", false);
      if (card.x !== 640 - 144 - 8)
        throw new Error("card stays inside the screen edge: " + card.x);
      Bar.Popups.close();
      if (card.visible)
        throw new Error("close hides the card");
      // The 144x64 card is 216x96 at 1.5x, in a 640x400 window.
      Bar.Popups.toggle("TEST-1", "test", true);
      if (card.width !== 216 || card.height !== 96 || card.x !== 212 || card.y !== 152)
        throw new Error("key binding popups are centred and 1.5x: " + [card.x, card.y, card.width, card.height]);
      if (entry.mapToItem(card, entry.width, entry.height).x !== 18 + 180)
        throw new Error("content scales with the card");
      Bar.Popups.close();
      Bar.Popups.toggle("TEST-1", "test", false);
      if (card.x !== 640 - 144 - 8 || card.y !== 42)
        throw new Error("closing resets centring: " + card.x + "," + card.y);
      Bar.Popups.close();
      console.log("PASS: popup state and card");
      Qt.quit();
    } catch (error) {
      console.error(error);
      Qt.exit(1);
    }
  })

  FloatingWindow {
    implicitHeight: 400
    implicitWidth: 640

    Item {
      id: button

      height: 36
      width: 40
      x: 300
    }
    Bar.BarPopup {
      id: card

      anchorItem: button
      name: "test"
      output: "TEST-1"

      Item {
        id: entry

        focus: true
        implicitHeight: 40
        implicitWidth: 120
      }
    }
  }
}
