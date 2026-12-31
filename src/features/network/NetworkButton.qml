import QtQuick
import Quickshell.Io
import Quickshell.Networking
import "../../../generated/features/network/Network.mjs" as NetworkLogic
import "../../theme"
import "../../ui/popup"
import "../../ui"

// Left click opens the Wi-Fi popup; hover shows the address.
BarButton {
  id: root

  property string address: ""
  readonly property var device: devices.find(device => device.connected && device.type === DeviceType.Wired) || devices.find(device => device.connected && device.type === DeviceType.Wifi) || null
  // The service's qmltypes mark ObjectModel as opaque; values is a runtime API.
  property var devices: Networking.devices.values // qmllint disable missing-property
  property int generation: 0
  readonly property string kind: device ? (device.type === DeviceType.Wired ? "wired" : "wifi") : !radio.enabled || !radio.hardware ? "off" : "disconnected"
  required property string output
  property string queriedInterface: ""
  property int queryGeneration: 0
  readonly property var radio: ({
      enabled: Networking.wifiEnabled,
      hardware: Networking.wifiHardwareEnabled
    })
  property bool refreshPending: false
  readonly property var wifi: device && device.type === DeviceType.Wifi ? device.networks.values.find(network => network.connected) : null

  // Fetch address details only on hover. Icon state is pushed by NetworkManager.
  function refreshAddress() {
    if (!device)
      return;
    if (query.running) {
      refreshPending = true;
      return;
    }
    refreshPending = false;
    queriedInterface = device.name;
    queryGeneration = generation;
    query.command = ["nmcli", "--escape", "no", "--get-values", "IP4.ADDRESS,IP6.ADDRESS", "device", "show", queriedInterface];
    query.running = true;
  }

  foreground: kind === "off" ? Style.red : Popups.isOpen(output, "network") ? Style.accent : Style.text
  text: NetworkLogic.networkIcon(kind, wifi ? wifi.signalStrength : 0)
  tooltip: NetworkLogic.networkTooltip(device ? device.name : "", address, kind, radio)

  onClicked: button => {
    if (button === Qt.LeftButton)
      Popups.toggle(output, "network", false);
  }
  onDeviceChanged: {
    generation++;
    address = "";
    if (hovered)
      refreshAddress();
  }
  onHoveredChanged: {
    if (hovered)
      refreshAddress();
  }

  Process {
    id: query

    stdout: StdioCollector {
      id: addresses
    }

    onExited: (code, status) => {
      if (root.device && root.device.name === root.queriedInterface && root.generation === root.queryGeneration) {
        root.address = code === 0 ? NetworkLogic.networkAddress(addresses.text) : "IP address unavailable";
      }
      if (code !== 0)
        console.warn("nmcli address query failed with exit code " + code);
      if (root.refreshPending)
        Qt.callLater(root.refreshAddress);
    }
  }
}
