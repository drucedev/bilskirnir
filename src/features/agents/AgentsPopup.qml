pragma ComponentBehavior: Bound
import QtQuick
import "../../../generated/features/agents/Agents.mjs" as AgentsLogic
import "../../theme"
import "../../ui/popup"

// Signed-in coding agents under the agents button: plan, and for each limit
// the share used and the time until it resets. Display only.
PopupCard {
  id: root

  // An AgentUsage.
  required property var service

  name: "agents"

  onOpenChanged: {
    if (open)
      service.refresh(3 * 60 * 1000);
  }

  Column {
    spacing: 14
    width: 360

    Label {
      color: Style.inactive
      text: "No signed-in agents"
      visible: root.service.rows.length === 0
    }
    Repeater {
      model: root.service.rows

      Column {
        id: agent

        required property var modelData

        spacing: 6
        width: parent.width

        Item {
          implicitHeight: name.implicitHeight
          width: parent.width

          Label {
            id: name

            text: agent.modelData.name
          }
          Label {
            anchors.right: parent.right
            color: Style.inactive
            text: agent.modelData.plan
          }
        }
        Repeater {
          model: agent.modelData.limits

          Item {
            id: limit

            readonly property bool high: modelData.percent >= AgentsLogic.agentLimitHigh
            required property var modelData

            Accessible.name: modelData.label + " " + modelData.percent + "%"
            Accessible.role: Accessible.ProgressBar
            implicitHeight: title.implicitHeight
            width: agent.width

            Label {
              id: title

              color: Style.inactive
              elide: Text.ElideRight
              text: limit.modelData.label
              width: 76
            }
            Rectangle {
              id: meter

              anchors.left: title.right
              anchors.leftMargin: 8
              anchors.right: percent.left
              anchors.verticalCenter: parent.verticalCenter
              color: Style.surface
              height: 4

              Rectangle {
                color: limit.high ? Style.red : Style.accent
                height: parent.height
                width: parent.width * limit.modelData.percent / 100
              }
            }
            Label {
              id: percent

              anchors.right: remaining.left
              color: limit.high ? Style.red : Style.text
              horizontalAlignment: Text.AlignRight
              text: limit.modelData.percent + "%"
              width: 48
            }
            Label {
              id: remaining

              anchors.right: parent.right
              color: Style.inactive
              horizontalAlignment: Text.AlignRight
              text: limit.modelData.left
              width: 76
            }
          }
        }
        Label {
          color: Style.inactive
          text: agent.modelData.note
          visible: text !== ""
          width: parent.width
          wrapMode: Text.Wrap
        }
      }
    }
  }

  component Label: Text {
    color: Style.text
    font.family: Style.fontFamily
    font.pixelSize: Style.fontSize
    textFormat: Text.PlainText
  }
}
