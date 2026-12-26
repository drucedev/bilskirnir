import QtQuick
import "../common"
import "BarLogic.mjs" as Logic

// Opens the agents popup (AgentsMenu); red when a subscription limit is nearly used up.
BarButton {
  id: root

  required property string output
  // An AgentUsage.
  required property var service

  foreground: Logic.agentsNearLimit(service.rows) ? Style.red : Popups.isOpen(output, "agents") ? Style.accent : Style.text
  text: "󰚩"
  tooltip: Logic.agentsTooltip(service.rows)

  onClicked: button => {
    if (button === Qt.LeftButton)
      Popups.toggle(output, "agents", false);
  }
}
