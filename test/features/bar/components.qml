//@ pragma UseQApplication
import QtQuick
import Quickshell
// The test runner copies this fixture beside the production modules.
import "src/features/audio"
import "src/features/bar/tray"
import "src/features/bar"
import "src/ui/popup"

ShellRoot {
  Component.onCompleted: Qt.callLater(() => {
    try {
      clock.date = new Date(2021, 0, 1, 12, 34);
      if (clock.text !== "Friday 12:34")
        throw new Error("English weekday/time: " + clock.text);
      clock.clicked(Qt.RightButton);
      if (clock.alternate)
        throw new Error("right click must not toggle clock");
      clock.clicked(Qt.LeftButton);
      if (clock.text !== "01 January W53 2021")
        throw new Error("English alternate date: " + clock.text);
      clock.clicked(Qt.LeftButton);
      if (clock.alternate)
        throw new Error("clock must toggle back");
      audio.clicked(Qt.LeftButton);
      if (!Popups.isOpen("TEST-1", "audio") || speaker.muted)
        throw new Error("left click opens the audio popup");
      audio.clicked(Qt.LeftButton);
      if (Popups.name !== "")
        throw new Error("left click closes the audio popup");
      audio.clicked(Qt.MiddleButton);
      if (!speaker.muted || microphone.muted)
        throw new Error("output mute");
      if (audio.badge !== "")
        throw new Error("no badge while the microphone is live");
      audio.clicked(Qt.RightButton);
      if (!microphone.muted)
        throw new Error("microphone mute");
      if (audio.badge !== "\uf131" || !audio.tooltip.includes("\nMicrophone muted\n"))
        throw new Error("muted microphone shows a badge and tooltip line");
      audio.scrolled(60, false);
      if (speaker.volume !== 0.5)
        throw new Error("partial wheel step");
      audio.scrolled(60, false);
      if (Math.abs(speaker.volume - 0.55) > 0.0001)
        throw new Error("5% scroll step");
      audio.scrolled(-240, false);
      if (Math.abs(speaker.volume - 0.45) > 0.0001)
        throw new Error("negative scroll steps");
      audio.scrolled(120, true);
      if (Math.abs(speaker.volume - 0.45) > 0.0001)
        throw new Error("horizontal volume scroll");
      speaker.volume = 0.99;
      audio.scrolled(120, false);
      if (speaker.volume !== 1)
        throw new Error("volume upper bound");
      speaker.volume = 0.01;
      audio.scrolled(-120, false);
      if (speaker.volume !== 0)
        throw new Error("volume lower bound");
      audio.sinkAudio = null;
      audio.sourceAudio = null;
      audio.clicked(Qt.MiddleButton);
      audio.clicked(Qt.RightButton);
      audio.scrolled(120, false);
      if (!audio.tooltip.startsWith("No audio output\n"))
        throw new Error("missing output handling");

      tray.clicked(Qt.LeftButton);
      tray.clicked(Qt.MiddleButton);
      tray.clicked(Qt.RightButton);
      trayItem.onlyMenu = true;
      tray.clicked(Qt.LeftButton);
      tray.scrolled(-120, true);
      if (trayItem.activations !== 1 || trayItem.secondary !== 1 || trayItem.menus !== 2)
        throw new Error("tray click dispatch");
      if (trayItem.delta !== -120 || !trayItem.horizontal)
        throw new Error("tray scroll");
      if (!tray.tooltip.includes("Details"))
        throw new Error("tray tooltip");
      console.log("PASS: component interactions");
      Qt.quit();
    } catch (error) {
      console.error(error);
      Qt.exit(1);
    }
  })

  Clock {
    id: clock
  }
  QtObject {
    id: speaker

    property bool muted: false
    property real volume: 0.5
  }
  QtObject {
    id: microphone

    property bool muted: false
    property real volume: 0.5
  }
  AudioButton {
    id: audio

    output: "TEST-1"
    sinkAudio: speaker
    sourceAudio: microphone
  }
  QtObject {
    id: trayItem

    property int activations: 0
    property int delta: 0
    property bool horizontal: false
    property string icon: ""
    property int menus: 0
    property bool onlyMenu: false
    property int secondary: 0
    property string title: "Test tray"
    property string tooltipDescription: "Details"
    property string tooltipTitle: "Test tooltip"

    function activate() {
      activations++;
    }
    function display(window, x, y) {
      if (!window || y !== 36)
        throw new Error("tray menu anchor");
      menus++;
    }
    function scroll(value, horizontalAxis) {
      delta = value;
      horizontal = horizontalAxis;
    }
    function secondaryActivate() {
      secondary++;
    }
  }
  FloatingWindow {
    TrayItem {
      id: tray

      item: trayItem
    }
  }
}
