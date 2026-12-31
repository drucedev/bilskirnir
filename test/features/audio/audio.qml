//@ pragma UseQApplication
import QtQuick
import Quickshell
// The test runner copies this fixture beside the production modules.
import "src/features/audio"
import "src/ui/popup"

ShellRoot {
  id: shell

  property var chosen: []
  // PwNode stand-ins; QML objects cannot declare an `id` property.
  readonly property var hdmi: node(55, "hdmi", "HDMI", true, hdmiAudio)
  readonly property var mic: node(57, "yeti-in", "Yeti", false, micAudio)
  readonly property var speakers: node(56, "yeti-out", "Yeti", true, speakerAudio)
  readonly property var stream: ({
      id: 83,
      name: "player",
      description: "",
      nickname: "",
      isSink: true,
      isStream: true,
      ready: true,
      audio: micAudio
    })

  function node(id: int, name: string, nickname: string, isSink: bool, audio: var): var {
    return {
      id: id,
      name: name,
      description: nickname + " description",
      nickname: nickname,
      isSink: isSink,
      isStream: false,
      ready: true,
      audio: audio
    };
  }

  Component.onCompleted: Qt.callLater(() => {
    try {
      if (!Popups.names.includes("audio"))
        throw new Error("audio menu declares its popup name");
      Popups.toggle("TEST-1", "audio", false);
      if (!menu.visible || !menu.activeFocus || menu.current !== 0)
        throw new Error("audio menu opens focused on the output volume");
      const labels = menu.rows.map(row => row.label).join(",");
      if (labels !== "Output,HDMI,Yeti,Input,Yeti")
        throw new Error("rows: " + labels);
      if (!menu.isDefault(menu.rows[2]) || menu.isDefault(menu.rows[1]) || !menu.isDefault(menu.rows[4]))
        throw new Error("default devices are marked");

      menu.step("output", 1);
      if (speakerAudio.volume !== 0.45)
        throw new Error("output step: " + speakerAudio.volume);
      menu.step("input", -1);
      if (micAudio.volume !== 0.95)
        throw new Error("input step: " + micAudio.volume);
      menu.setVolume("output", 1.4);
      if (speakerAudio.volume !== 1)
        throw new Error("slider clamps");
      menu.setVolume("output", 0.333);
      if (speakerAudio.volume !== 0.33)
        throw new Error("slider rounds to whole percent");

      menu.activate(0);
      if (!speakerAudio.muted)
        throw new Error("activating the volume row mutes");
      menu.toggleMute("input");
      if (!micAudio.muted)
        throw new Error("microphone mute");

      menu.activate(1);
      if (shell.chosen.length !== 1 || shell.chosen[0] !== shell.hdmi || !menu.visible)
        throw new Error("activating a device row chooses it and keeps the menu open");

      menu.current = 4;
      menu.move(1);
      if (menu.current !== 0)
        throw new Error("selection wraps");
      menu.move(-1);
      if (menu.current !== 4)
        throw new Error("selection wraps backwards");

      menu.nodes = [shell.hdmi];
      if (menu.current !== 2 || menu.rows.length !== 3)
        throw new Error("selection stays in range when devices go away");
      menu.activate(1);
      menu.nodes = [];
      menu.sinkNode = null;
      menu.activate(0);
      menu.step("output", 1);
      if (shell.chosen.length !== 2)
        throw new Error("missing devices are ignored");
      Popups.close();
      console.log("PASS: audio menu");
      Qt.quit();
    } catch (error) {
      console.error(error);
      Qt.exit(1);
    }
  })

  QtObject {
    id: hdmiAudio

    property bool muted: false
    property real volume: 0.4
  }
  QtObject {
    id: speakerAudio

    property bool muted: false
    property real volume: 0.4
  }
  QtObject {
    id: micAudio

    property bool muted: false
    property real volume: 1
  }
  FloatingWindow {
    implicitHeight: 400
    implicitWidth: 640

    AudioButton {
      id: audio

      output: "TEST-1"
      x: 580
    }
    AudioPopup {
      id: menu

      anchorItem: audio
      choose: node => shell.chosen = shell.chosen.concat([node])
      nodes: [shell.speakers, shell.hdmi, shell.mic, shell.stream]
      output: "TEST-1"
      sinkNode: shell.speakers
      sourceNode: shell.mic
    }
  }
}
