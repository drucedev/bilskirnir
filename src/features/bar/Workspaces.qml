pragma ComponentBehavior: Bound
import QtQuick
import "../../../generated/features/bar/Labels.mjs" as LabelsLogic
import "../../theme"
import "../../ui"

Row {
  id: root

  required property var service

  Repeater {
    model: root.service.workspaces

    BarButton {
      required property var modelData

      Accessible.name: LabelsLogic.workspaceLabel(modelData) + " on " + modelData.output
      foreground: modelData.is_focused ? Style.accent : Style.inactive
      text: String(modelData.idx)
      tooltip: LabelsLogic.workspaceLabel(modelData)

      onClicked: button => {
        if (button === Qt.LeftButton)
          root.service.focus(modelData.id);
      }
    }
  }
}
