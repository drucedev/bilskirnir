//@ pragma UseQApplication
import QtQuick
import Quickshell
import Quickshell.Networking
// The test runner copies this fixture beside the production modules.
import "src/features/network"
import "src/ui/popup"

ShellRoot {
  id: shell

  property var switched: []

  function password(): var {
    const find = item => {
      if (item.echoMode === TextInput.Password)
        return item;
      for (const child of item.children) {
        const found = find(child);
        if (found)
          return found;
      }
      return null;
    };
    return find(menu);
  }

  Component.onCompleted: Qt.callLater(() => {
    try {
      if (!Popups.names.includes("network"))
        throw new Error("network menu declares its popup name");
      button.clicked(Qt.LeftButton);
      if (!menu.visible || !menu.activeFocus || menu.current !== 0)
        throw new Error("left click opens the menu focused on the Wi-Fi switch");
      if (!wifi.scannerEnabled)
        throw new Error("the menu scans while open");
      const names = menu.rows.map(row => row.name).join(",");
      if (names !== "home,saved,guest,cafe,corp")
        throw new Error("rows: " + names);

      menu.activate(0);
      if (shell.switched.join(",") !== "false")
        throw new Error("the switch row turns Wi-Fi off");
      menu.radio = {
        enabled: false,
        hardware: true
      };
      if (menu.rows.length !== 0 || wifi.scannerEnabled)
        throw new Error("Wi-Fi off hides networks and stops scanning");
      menu.radio = {
        enabled: true,
        hardware: true
      };

      menu.move(1);
      menu.activate(menu.current);
      if (home.calls !== "disconnect")
        throw new Error("activating the connected network disconnects");
      menu.activate(2);
      if (saved.calls !== "connect" || menu.pending !== "saved")
        throw new Error("a saved network connects without a password");
      saved.connected = true;
      if (menu.pending !== "")
        throw new Error("a finished connection clears pending");

      menu.activate(3);
      if (menu.prompt !== "guest" || guest.calls !== "")
        throw new Error("a new secured network asks for a password");
      if (!password().activeFocus)
        throw new Error("the password field takes focus");
      menu.submit("");
      if (guest.calls !== "")
        throw new Error("an empty password is ignored");
      menu.submit("hunter2");
      if (guest.calls !== "psk:hunter2" || menu.prompt !== "" || menu.pending !== "guest")
        throw new Error("submitting joins with the password");
      guest.connectionFailed(ConnectionFailReason.NoSecrets);
      if (menu.prompt !== "guest" || !menu.message.startsWith("Wrong or missing password"))
        throw new Error("a rejected password asks again: " + menu.message);
      menu.prompt = "";

      menu.activate(4);
      cafe.connectionFailed(ConnectionFailReason.WifiNetworkLost);
      if (cafe.calls !== "connect" || menu.prompt !== "" || menu.message !== "cafe went out of range.")
        throw new Error("an open network connects; failures are reported: " + menu.message);
      menu.activate(5);
      if (corp.calls !== "" || !menu.message.includes("nmtui"))
        throw new Error("enterprise networks point to nmtui");

      menu.forget(3);
      if (menu.armed !== "")
        throw new Error("only saved networks can be forgotten");
      menu.forget(2);
      if (saved.calls !== "connect" || menu.armed !== "saved")
        throw new Error("the first forget arms");
      menu.move(1);
      if (menu.armed !== "")
        throw new Error("moving disarms");
      menu.forget(2);
      menu.forget(2);
      if (saved.calls !== "connect,forget")
        throw new Error("the second forget forgets");

      menu.select("cafe");
      cafe.signalStrength = 0.95;
      if (menu.keys[menu.current] !== "cafe" || menu.current !== 3)
        throw new Error("the selection follows its network across a resort");
      wifi.networks = {
        values: [home]
      };
      if (menu.current !== 0)
        throw new Error("a vanished selection falls back to the switch");

      menu.prompt = "home";
      menu.message = "stale";
      Popups.close();
      if (wifi.scannerEnabled)
        throw new Error("closing stops scanning");
      button.clicked(Qt.LeftButton);
      if (menu.prompt !== "" || menu.message !== "" || menu.selected !== "")
        throw new Error("reopening starts fresh");
      Popups.close();
      console.log("PASS: network menu");
      Qt.quit();
    } catch (error) {
      console.error(error);
      Qt.exit(1);
    }
  })

  Net {
    id: home

    connected: true
    known: true
    name: "home"
    signalStrength: 0.4
  }
  Net {
    id: saved

    known: true
    name: "saved"
    signalStrength: 0.2
  }
  Net {
    id: guest

    name: "guest"
    signalStrength: 0.9
  }
  Net {
    id: cafe

    name: "cafe"
    security: WifiSecurityType.Open
  }
  Net {
    id: corp

    name: "corp"
    security: WifiSecurityType.Wpa2Eap
    signalStrength: 0.3
  }
  Net {
    id: hidden

    name: ""
  }
  QtObject {
    id: wifi

    property bool connected: true
    property string name: "wlan0"
    property var networks: ({
        values: [corp, hidden, cafe, guest, saved, home]
      })
    property bool scannerEnabled: false
    property int type: DeviceType.Wifi
  }
  FloatingWindow {
    implicitHeight: 400
    implicitWidth: 640

    NetworkButton {
      id: button

      output: "TEST-1"
      x: 560
    }
    NetworkPopup {
      id: menu

      anchorItem: button
      devices: [wifi]
      output: "TEST-1"
      radio: ({
          enabled: true,
          hardware: true
        })
      setWifi: enabled => shell.switched = shell.switched.concat([enabled])
    }
  }

  component Net: QtObject {
    property string calls: ""
    property bool connected: false
    property bool known: false
    property string name
    property int security: WifiSecurityType.Wpa2Psk
    property real signalStrength: 0.5
    property bool stateChanging: false

    signal connectionFailed(int reason)

    function connect(): void {
      record("connect");
    }
    function connectWithPsk(psk: string): void {
      record("psk:" + psk);
    }
    function disconnect(): void {
      record("disconnect");
    }
    function forget(): void {
      record("forget");
    }
    function record(call: string): void {
      calls = calls ? calls + "," + call : call;
    }
  }
}
