import QtQuick
import Quickshell.Services.Pipewire
import "../common"
import "BarLogic.mjs" as Logic

// Left click opens the audio popup (AudioMenu), middle click mutes output,
// right click mutes the microphone, and scrolling changes output volume. A
// muted microphone shows as a red badge.
BarButton {
  id: root

  readonly property bool headphones: sink && sink.ready && (sink.properties["device.form-factor"] === "headphones" || /headphone|headset/i.test(sink.description))
  required property string output
  readonly property PwNode sink: Pipewire.defaultAudioSink
  property var sinkAudio: sink && sink.ready ? sink.audio : null
  readonly property PwNode source: Pipewire.defaultAudioSource
  property var sourceAudio: source && source.ready ? source.audio : null
  property real wheelRemainder: 0

  badge: sourceAudio && sourceAudio.muted ? Logic.micIcon(true) : ""
  foreground: sinkAudio && sinkAudio.muted ? Style.red : Popups.isOpen(output, "audio") ? Style.accent : Style.text
  text: Logic.audioIcon(sinkAudio ? sinkAudio.volume : 0, sinkAudio ? sinkAudio.muted : false, headphones)
  tooltip: (sinkAudio ? "Volume: " + Math.round(sinkAudio.volume * 100) + "%" : "No audio output") + (sourceAudio && sourceAudio.muted ? "\nMicrophone muted" : "") + "\n\nMiddle-click: mute\nRight-click: mute microphone"

  onClicked: button => {
    if (button === Qt.LeftButton) {
      Popups.toggle(output, "audio", false);
      return;
    }
    const audio = button === Qt.MiddleButton ? root.sinkAudio : button === Qt.RightButton ? root.sourceAudio : null;
    if (audio)
      audio.muted = !audio.muted;
  }
  onScrolled: (delta, horizontal) => {
    if (horizontal || !root.sinkAudio)
      return;
    const result = Logic.wheelSteps(root.wheelRemainder, delta);
    root.wheelRemainder = result.remainder;
    if (result.steps)
      root.sinkAudio.volume = Logic.stepVolume(root.sinkAudio.volume, result.steps);
  }
  onSinkAudioChanged: wheelRemainder = 0

  PwObjectTracker {
    objects: [root.sink, root.source]
  }
}
