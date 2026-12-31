pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Wayland
import "../../theme"
import "../agents"
import "../audio"
import "../network"
import "../power"
import "tray"

// One bar per output; Shell.qml creates it for each selected screen.
// Quickshell selects the creatable layer-shell backend at runtime.
// qmllint disable uncreatable-type
PanelWindow {
  // qmllint enable uncreatable-type
  id: root

  required property var agentUsage
  readonly property alias agentsAnchor: agents
  readonly property alias audioAnchor: audio
  required property var modelData
  readonly property alias networkAnchor: network
  readonly property alias powerAnchor: power
  required property var service

  WlrLayershell.layer: WlrLayer.Top
  WlrLayershell.namespace: "quickshell-bar"
  color: Style.background
  exclusiveZone: Style.barHeight
  implicitHeight: Style.barHeight
  screen: modelData

  anchors {
    left: true
    right: true
    top: true
  }
  Row {
    anchors.left: parent.left
    anchors.leftMargin: 8
    anchors.verticalCenter: parent.verticalCenter
    spacing: 12

    Workspaces {
      service: root.service
    }
    FocusedApp {
      service: root.service
    }
  }
  Clock {
    anchors.centerIn: parent
  }
  Row {
    anchors.right: parent.right
    anchors.rightMargin: 8
    anchors.verticalCenter: parent.verticalCenter
    spacing: 20

    Tray {
    }
    AgentsButton {
      id: agents

      output: root.modelData.name
      service: root.agentUsage
    }
    NetworkButton {
      id: network

      output: root.modelData.name
    }
    AudioButton {
      id: audio

      output: root.modelData.name
    }
    PowerButton {
      id: power

      output: root.modelData.name
    }
  }
}
