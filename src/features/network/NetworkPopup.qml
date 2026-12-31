pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Networking
import "../../../generated/features/network/Network.mjs" as NetworkLogic
import "../../theme"
import "../../ui/popup"

// Wi-Fi under the network button: a Wi-Fi switch and the networks in range,
// scanned only while open. Arrows or j/k move; Enter or Space toggles Wi-Fi,
// connects, disconnects, or asks for a password; Delete or f forgets a saved
// network after a second press. Right click forgets too.
PopupCard {
  id: root

  // The saved network awaiting its confirming second forget, or "".
  property string armed: ""
  readonly property int current: Math.max(0, keys.indexOf(selected))
  // NetworkManager devices; a test replaces them with stand-ins. The qmltypes
  // leave ObjectModel untyped, so qmllint cannot see `values`.
  property var devices: Networking.devices.values // qmllint disable missing-property
  readonly property var keys: [""].concat(rows.map(row => row.name))
  property string message: ""
  readonly property var networks: wifiDevice ? wifiDevice.networks.values : []
  // The network a connection was started for, or "".
  property string pending: ""
  readonly property var pendingNetwork: NetworkLogic.wifiNetwork(pending, networks)
  // The network the password field is for, or "".
  property string prompt: ""
  property var radio: ({
      enabled: Networking.wifiEnabled,
      hardware: Networking.wifiHardwareEnabled
    })
  readonly property var rows: radio.enabled && radio.hardware ? NetworkLogic.wifiRows(networks, [WifiSecurityType.Open, WifiSecurityType.Owe], [WifiSecurityType.Wpa2Eap, WifiSecurityType.WpaEap, WifiSecurityType.Wpa3SuiteB192]) : []
  // The selected row by network name, so rescans cannot move it; "" is the
  // Wi-Fi switch.
  property string selected: ""
  // Switches Wi-Fi; a test replaces it.
  property var setWifi: enabled => {
    Networking.wifiEnabled = enabled;
  }
  readonly property var wifiDevice: devices.find(device => device.type === DeviceType.Wifi) || null
  readonly property var wired: devices.find(device => device.connected && device.type === DeviceType.Wired) || null

  function activate(index: int): void {
    if (index < 0 || index >= keys.length)
      return;
    select(keys[index]);
    if (index === 0) {
      if (radio.hardware)
        setWifi(!radio.enabled);
      return;
    }
    const row = rows[index - 1];
    const network = NetworkLogic.wifiNetwork(row.name, networks);
    if (!network)
      return;
    message = "";
    const action = NetworkLogic.wifiAction(row);
    if (action === "disconnect") {
      network.disconnect();
    } else if (action === "connect") {
      pending = row.name;
      network.connect();
    } else if (action === "password") {
      prompt = row.name;
    } else {
      message = row.name + " needs an enterprise login; set it up with nmtui.";
    }
  }
  function failed(reason: int): void {
    const name = pending;
    const row = rows.find(entry => entry.name === name);
    pending = "";
    if (reason === ConnectionFailReason.NoSecrets && row && row.secure && !row.enterprise) {
      message = "Wrong or missing password for " + name + ".";
      prompt = name;
    } else if (reason === ConnectionFailReason.WifiAuthTimeout) {
      message = "Timed out joining " + name + ".";
    } else if (reason === ConnectionFailReason.WifiNetworkLost) {
      message = name + " went out of range.";
    } else {
      message = "Could not connect to " + name + ".";
    }
  }
  function forget(index: int): void {
    const row = rows[index - 1];
    if (!row || !row.known)
      return;
    select(row.name);
    if (armed !== row.name) {
      armed = row.name;
      disarm.restart();
      return;
    }
    armed = "";
    const network = NetworkLogic.wifiNetwork(row.name, networks);
    if (network)
      network.forget();
  }
  function move(delta: int): void {
    select(keys[(current + delta + keys.length) % keys.length]);
  }
  function scan(): void {
    if (wifiDevice)
      wifiDevice.scannerEnabled = open && radio.enabled;
  }
  function select(key: string): void {
    if (key !== armed)
      armed = "";
    selected = key;
  }
  function submit(password: string): void {
    const network = NetworkLogic.wifiNetwork(prompt, networks);
    if (!network || password === "")
      return;
    pending = prompt;
    message = "";
    prompt = "";
    network.connectWithPsk(password);
  }

  name: "network"

  onCurrentChanged: {
    // Keep the selected network inside the scrolled list.
    const top = (current - 1) * 34;
    if (current === 0 || top < scroller.contentY)
      scroller.contentY = Math.max(0, top);
    else if (top + 34 > scroller.contentY + scroller.height)
      scroller.contentY = top + 34 - scroller.height;
  }
  onOpenChanged: {
    armed = "";
    message = "";
    pending = "";
    prompt = "";
    selected = "";
    scan();
  }
  onPromptChanged: {
    if (prompt === "")
      list.forceActiveFocus();
  }
  onRadioChanged: scan()
  onWifiDeviceChanged: scan()

  Connections {
    function onConnectedChanged(): void {
      if (root.pendingNetwork.connected)
        root.pending = "";
    }
    function onConnectionFailed(reason: int): void {
      root.failed(reason);
    }

    ignoreUnknownSignals: true
    target: root.pendingNetwork
  }
  Timer {
    id: disarm

    interval: 4000

    onTriggered: root.armed = ""
  }
  Item {
    id: list

    focus: true
    implicitHeight: content.implicitHeight
    implicitWidth: 320

    Keys.onPressed: event => {
      const key = event.key;
      if (key === Qt.Key_Down || key === Qt.Key_J || key === Qt.Key_Tab)
        root.move(1);
      else if (key === Qt.Key_Up || key === Qt.Key_K || key === Qt.Key_Backtab)
        root.move(-1);
      else if (key === Qt.Key_Return || key === Qt.Key_Enter || key === Qt.Key_Space)
        root.activate(root.current);
      else if (key === Qt.Key_Delete || key === Qt.Key_F)
        root.forget(root.current);
      else {
        // Esc and the rest reach the popup layer.
        event.accepted = false;
        return;
      }
      event.accepted = true;
    }

    Column {
      id: content

      width: parent.width

      Text {
        bottomPadding: 6
        color: Style.inactive
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        leftPadding: 10
        text: root.wired ? NetworkLogic.networkIcon("wired", 0) + "  Wired: " + root.wired.name : ""
        textFormat: Text.PlainText
        visible: !!root.wired
      }
      // The Wi-Fi switch.
      Rectangle {
        Accessible.checkable: true
        Accessible.checked: root.radio.enabled
        Accessible.name: "Wi-Fi"
        Accessible.role: Accessible.CheckBox
        color: root.current === 0 ? Style.surface : "transparent"
        implicitHeight: 34
        width: content.width

        Accessible.onPressAction: root.activate(0)

        MouseArea {
          anchors.fill: parent
          hoverEnabled: true

          onClicked: root.activate(0)
          onEntered: root.select("")
        }
        Text {
          anchors.verticalCenter: parent.verticalCenter
          color: root.radio.enabled && root.radio.hardware ? Style.text : Style.red
          font.family: Style.fontFamily
          font.pixelSize: Style.fontSize
          text: NetworkLogic.networkIcon(root.radio.enabled && root.radio.hardware ? "wifi" : "off", 1)
          textFormat: Text.PlainText
          x: 10
        }
        Text {
          anchors.left: parent.left
          anchors.leftMargin: 40
          anchors.verticalCenter: parent.verticalCenter
          color: Style.text
          font.family: Style.fontFamily
          font.pixelSize: Style.fontSize
          text: "Wi-Fi"
          textFormat: Text.PlainText
        }
        Text {
          anchors.right: parent.right
          anchors.rightMargin: 10
          anchors.verticalCenter: parent.verticalCenter
          color: Style.red
          font.family: Style.fontFamily
          font.pixelSize: Style.fontSize
          text: "Blocked"
          textFormat: Text.PlainText
          visible: !root.radio.hardware
        }
        Rectangle {
          anchors.right: parent.right
          anchors.rightMargin: 10
          anchors.verticalCenter: parent.verticalCenter
          border.color: root.radio.enabled ? Style.accent : Style.inactive
          border.width: 1
          color: root.radio.enabled ? Style.accent : "transparent"
          height: 16
          visible: root.radio.hardware
          width: 32

          Rectangle {
            anchors.verticalCenter: parent.verticalCenter
            color: root.radio.enabled ? Style.base : Style.inactive
            height: 10
            width: 10
            x: root.radio.enabled ? parent.width - width - 3 : 3
          }
        }
      }
      Text {
        bottomPadding: 8
        color: Style.inactive
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        leftPadding: 40
        text: !root.radio.hardware ? "Blocked by the hardware switch" : !root.radio.enabled ? "Wi-Fi is off" : !root.wifiDevice ? "No Wi-Fi device" : "Scanning…"
        textFormat: Text.PlainText
        topPadding: 8
        visible: root.rows.length === 0
      }
      Flickable {
        id: scroller

        boundsBehavior: Flickable.StopAtBounds
        clip: true
        contentHeight: networkList.implicitHeight
        height: Math.min(networkList.implicitHeight, 8 * 34)
        interactive: contentHeight > height
        visible: root.rows.length > 0
        width: content.width

        Column {
          id: networkList

          width: scroller.width

          Repeater {
            model: root.rows

            Rectangle {
              id: entry

              readonly property bool armed: root.armed === modelData.name
              readonly property bool busy: modelData.busy || (root.pending === modelData.name && !modelData.connected)
              required property int index
              required property var modelData

              Accessible.name: modelData.name
              Accessible.role: Accessible.MenuItem
              color: root.current === index + 1 ? Style.surface : "transparent"
              implicitHeight: 34
              width: networkList.width

              Accessible.onPressAction: root.activate(index + 1)

              MouseArea {
                acceptedButtons: Qt.LeftButton | Qt.RightButton
                anchors.fill: parent
                hoverEnabled: true

                onClicked: mouse => {
                  if (mouse.button === Qt.RightButton)
                    root.forget(entry.index + 1);
                  else
                    root.activate(entry.index + 1);
                }
                onEntered: root.select(entry.modelData.name)
              }
              Text {
                anchors.verticalCenter: parent.verticalCenter
                color: entry.modelData.connected ? Style.accent : Style.text
                font.family: Style.fontFamily
                font.pixelSize: Style.fontSize
                text: NetworkLogic.networkIcon("wifi", entry.modelData.signal)
                textFormat: Text.PlainText
                x: 10
              }
              Text {
                anchors.left: parent.left
                anchors.leftMargin: 40
                anchors.right: badges.left
                anchors.rightMargin: 8
                anchors.verticalCenter: parent.verticalCenter
                color: entry.modelData.connected ? Style.accent : Style.text
                elide: Text.ElideRight
                font.family: Style.fontFamily
                font.pixelSize: Style.fontSize
                text: entry.modelData.name
                textFormat: Text.PlainText
              }
              // Forget prompt, progress, or connected check, then a lock.
              Row {
                id: badges

                anchors.right: parent.right
                anchors.rightMargin: 10
                anchors.verticalCenter: parent.verticalCenter
                spacing: 8

                Text {
                  color: entry.armed ? Style.red : entry.busy ? Style.inactive : Style.accent
                  font.family: Style.fontFamily
                  font.pixelSize: Style.fontSize
                  text: entry.armed ? "Forget? Press again" : entry.busy ? "Connecting…" : entry.modelData.connected ? "\uf00c" : ""
                  textFormat: Text.PlainText
                  visible: text !== ""
                }
                Text {
                  color: Style.inactive
                  font.family: Style.fontFamily
                  font.pixelSize: Style.fontSize
                  text: "\uf023"
                  textFormat: Text.PlainText
                  visible: entry.modelData.secure && !entry.armed
                }
              }
            }
          }
        }
      }
      // The password field sits outside the Repeater: rescans rebuild the rows.
      Column {
        spacing: 4
        topPadding: 8
        visible: root.prompt !== ""
        width: content.width

        Text {
          color: Style.inactive
          elide: Text.ElideRight
          font.family: Style.fontFamily
          font.pixelSize: Style.fontSize
          leftPadding: 10
          text: "Password for " + root.prompt
          textFormat: Text.PlainText
          width: parent.width
        }
        Rectangle {
          border.color: Style.accent
          border.width: 1
          color: Style.surface
          implicitHeight: 34
          width: parent.width

          TextInput {
            id: password

            Accessible.name: "Password for " + root.prompt
            Accessible.passwordEdit: true
            Accessible.role: Accessible.EditableText
            anchors.left: parent.left
            anchors.leftMargin: 10
            anchors.right: parent.right
            anchors.rightMargin: 10
            anchors.verticalCenter: parent.verticalCenter
            clip: true
            color: Style.text
            echoMode: TextInput.Password
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            selectByMouse: true
            visible: root.prompt !== ""

            Keys.onPressed: event => {
              if (event.key === Qt.Key_Return || event.key === Qt.Key_Enter)
                root.submit(text);
              else if (event.key === Qt.Key_Escape)
                root.prompt = "";
              else
                return;
              event.accepted = true;
            }
            onVisibleChanged: {
              text = "";
              if (visible)
                forceActiveFocus();
            }
          }
          Text {
            anchors.left: parent.left
            anchors.leftMargin: 10
            anchors.verticalCenter: parent.verticalCenter
            color: Style.inactive
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            text: "Enter to join, Esc to cancel"
            textFormat: Text.PlainText
            visible: password.text === ""
          }
        }
      }
      Text {
        color: Style.red
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        leftPadding: 10
        rightPadding: 10
        text: root.message
        textFormat: Text.PlainText
        topPadding: 8
        visible: root.message !== ""
        width: content.width
        wrapMode: Text.Wrap
      }
    }
  }
}
