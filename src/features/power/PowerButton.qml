import QtQuick
import "../../theme"
import "../../ui/popup"
import "../../ui"

// Opens the power menu on this bar's output.
BarButton {
  id: root

  required property string output

  foreground: hovered || Popups.isOpen(output, "power") ? Style.red : Style.text
  text: "󰐥"
  tooltip: "Power\n\nSuper + Alt + Space"

  onClicked: button => {
    if (button === Qt.LeftButton)
      Popups.toggle(output, "power", false);
  }
}
