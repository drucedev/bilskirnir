pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import "../../../generated/features/power/Power.mjs" as PowerLogic
import "../../compositor"
import "../../theme"
import "../../ui/popup"

// Session actions under the power button. Arrows or j/k move, Enter or Space
// activates, and each row's letter runs it directly. Restart and Power off
// need a second activation; with Alt held, Restart reboots to firmware setup.
PopupCard {
  id: root

  property bool alt: false
  // The id of the action awaiting its confirming second activation, or "".
  property string armed: ""
  property int current: 0
  // Runs an action's command; a test replaces it.
  property var execute: command => Quickshell.execDetached(command)

  function activate(index: int, withAlt: bool): void {
    const action = PowerLogic.powerAction(index, withAlt, Compositor.name);
    if (!action)
      return;
    current = index;
    const step = PowerLogic.powerStep(armed, action);
    armed = step.armed;
    if (step.run) {
      Popups.close();
      execute(action.command);
    } else {
      disarm.restart();
    }
  }
  function move(delta: int): void {
    const count = PowerLogic.powerActions.length;
    current = (current + delta + count) % count;
    armed = "";
  }

  name: "power"

  onOpenChanged: {
    alt = false;
    armed = "";
    current = 0;
  }

  Timer {
    id: disarm

    interval: 4000

    onTriggered: root.armed = ""
  }
  Item {
    focus: true
    implicitHeight: rows.implicitHeight
    implicitWidth: 300

    Keys.onPressed: event => {
      const key = event.key;
      if (key === Qt.Key_Alt)
        root.alt = true;
      else if (key === Qt.Key_Down || key === Qt.Key_J || key === Qt.Key_Tab)
        root.move(1);
      else if (key === Qt.Key_Up || key === Qt.Key_K || key === Qt.Key_Backtab)
        root.move(-1);
      else if (key === Qt.Key_Return || key === Qt.Key_Enter || key === Qt.Key_Space)
        root.activate(root.current, root.alt);
      else {
        // Key codes, not text: Alt and keyboard layouts change the text.
        const index = PowerLogic.powerKeyIndex(key >= Qt.Key_A && key <= Qt.Key_Z ? String.fromCharCode(key) : "");
        if (index < 0) {
          // Esc and the rest reach the popup layer.
          event.accepted = false;
          return;
        }
        root.activate(index, root.alt);
      }
      event.accepted = true;
    }
    Keys.onReleased: event => {
      if (event.key === Qt.Key_Alt)
        root.alt = false;
    }

    Column {
      id: rows

      width: parent.width

      Repeater {
        model: PowerLogic.powerActions

        Rectangle {
          id: row

          readonly property var action: PowerLogic.powerAction(index, root.alt)
          readonly property bool armedRow: root.armed === action.id
          required property int index

          Accessible.name: action.label
          Accessible.role: Accessible.MenuItem
          color: root.current === index ? Style.surface : "transparent"
          implicitHeight: 34
          width: rows.width

          Accessible.onPressAction: root.activate(index, root.alt)

          Text {
            anchors.verticalCenter: parent.verticalCenter
            color: row.armedRow ? Style.red : Style.text
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            text: row.action.icon
            textFormat: Text.PlainText
            x: 10
          }
          Text {
            anchors.left: parent.left
            anchors.leftMargin: 40
            anchors.right: hint.left
            anchors.rightMargin: 8
            anchors.verticalCenter: parent.verticalCenter
            color: row.armedRow ? Style.red : Style.text
            elide: Text.ElideRight
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            text: PowerLogic.powerLabel(row.action, root.armed)
            textFormat: Text.PlainText
          }
          Text {
            id: hint

            anchors.right: parent.right
            anchors.rightMargin: 10
            anchors.verticalCenter: parent.verticalCenter
            color: Style.inactive
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            text: row.armedRow ? "" : row.action.key
            textFormat: Text.PlainText
          }
          MouseArea {
            anchors.fill: parent
            hoverEnabled: true

            onClicked: mouse => root.activate(row.index, root.alt || (mouse.modifiers & Qt.AltModifier) !== 0)
            onEntered: {
              if (root.current !== row.index)
                root.move(row.index - root.current);
            }
          }
        }
      }
    }
  }
}
