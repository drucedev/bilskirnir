import QtQuick
import Quickshell
import Quickshell.Wayland
import "../common"

// Transparent overlay on one output, shown on every output while any popup is
// open; outputs without a bar get one holding only key-binding popups. A click below
// the bar (anywhere without one) on any output closes the popup; the bar
// strip is left out of the input region, so bar buttons keep working and can
// switch popups. The output showing the popup takes the keyboard, so Esc and
// key navigation work even when the popup was opened by an IPC key binding.
// Quickshell selects the creatable layer-shell backend at runtime.
// qmllint disable uncreatable-type
PanelWindow {
  // qmllint enable uncreatable-type
  id: root

  // False on outputs without a bar, so the whole output dismisses.
  property bool bar: true

  // The output name, which BarPopup cards on this layer also take.
  required property string output
  // BarPopup cards, positioned in screen coordinates.
  default property alias popups: scope.data
  readonly property bool showsPopup: Popups.name !== "" && Popups.output === output

  WlrLayershell.keyboardFocus: showsPopup ? WlrKeyboardFocus.Exclusive : WlrKeyboardFocus.None
  WlrLayershell.layer: WlrLayer.Overlay
  WlrLayershell.namespace: "bilskirnir-popup"
  color: "transparent"
  exclusionMode: ExclusionMode.Ignore
  visible: Popups.name !== ""

  mask: Region {
    item: dismiss
  }

  anchors {
    bottom: true
    left: true
    right: true
    top: true
  }
  MouseArea {
    id: dismiss

    anchors.fill: parent
    anchors.topMargin: root.bar ? Style.barHeight : 0

    onClicked: Popups.close()
  }
  FocusScope {
    id: scope

    anchors.fill: parent
    focus: true

    Keys.onEscapePressed: Popups.close()
  }
}
