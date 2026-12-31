import QtQuick
import "../../../generated/features/agents/Agents.mjs" as AgentsLogic
import "../../theme"
import "../../ui/popup"
import "../../ui"

// Opens the agents popup; red when a subscription limit is nearly used up.
BarButton {
  id: root

  required property string output
  // An AgentUsage.
  required property var service

  foreground: AgentsLogic.agentsNearLimit(service.rows) ? Style.red : Popups.isOpen(output, "agents") ? Style.accent : Style.text
  text: "󰚩"
  tooltip: AgentsLogic.agentsTooltip(service.rows)

  onClicked: button => {
    if (button === Qt.LeftButton)
      Popups.toggle(output, "agents", false);
  }
}
