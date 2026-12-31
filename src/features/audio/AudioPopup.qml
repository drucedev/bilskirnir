pragma ComponentBehavior: Bound
import QtQuick
import Quickshell.Services.Pipewire
import "../../../generated/features/audio/Audio.mjs" as AudioLogic
import "../../theme"
import "../../ui/popup"

// Output and input volume and device choice under the audio button. Arrows or
// j/k move; Left/Right or h/l change the selected section's volume; Enter or
// Space mutes on a volume row and picks the device on a device row; m mutes.
PopupCard {
  id: root

  // Makes a node the default device; a test replaces it.
  property var choose: node => {
    if (node.isSink)
      Pipewire.preferredDefaultAudioSink = node;
    else
      Pipewire.preferredDefaultAudioSource = node;
  }
  property int current: 0
  // PipeWire nodes; a test replaces them with stand-ins. The qmltypes leave
  // ObjectModel untyped, so qmllint cannot see `values`.
  property var nodes: Pipewire.nodes.values // qmllint disable missing-property
  readonly property var rows: AudioLogic.audioRows(nodes)
  property var sinkAudio: sinkNode && sinkNode.ready ? sinkNode.audio : null
  property var sinkNode: Pipewire.defaultAudioSink
  property var sourceAudio: sourceNode && sourceNode.ready ? sourceNode.audio : null
  property var sourceNode: Pipewire.defaultAudioSource

  function activate(index: int): void {
    const row = rows[index];
    if (!row)
      return;
    current = index;
    if (row.id < 0) {
      toggleMute(row.section);
      return;
    }
    const node = AudioLogic.audioRowNode(row, nodes);
    if (node)
      choose(node);
  }
  function audioOf(section: string): var {
    return section === "output" ? sinkAudio : sourceAudio;
  }
  function isDefault(row: var): bool {
    const node = row.section === "output" ? sinkNode : sourceNode;
    return row.id >= 0 && !!node && node.id === row.id && node.name === row.name;
  }
  function move(delta: int): void {
    current = (current + delta + rows.length) % rows.length;
  }
  function setVolume(section: string, volume: real): void {
    const audio = audioOf(section);
    if (audio)
      audio.volume = Math.max(0, Math.min(1, Math.round(volume * 100) / 100));
  }
  function step(section: string, steps: int): void {
    const audio = audioOf(section);
    if (audio)
      audio.volume = AudioLogic.stepVolume(audio.volume, steps);
  }
  function toggleMute(section: string): void {
    const audio = audioOf(section);
    if (audio)
      audio.muted = !audio.muted;
  }

  name: "audio"

  onOpenChanged: current = 0
  onRowsChanged: current = Math.min(current, rows.length - 1)

  PwObjectTracker {
    objects: [root.sinkNode, root.sourceNode]
  }
  Item {
    focus: true
    implicitHeight: list.implicitHeight
    implicitWidth: 320

    Keys.onPressed: event => {
      const key = event.key;
      const section = root.rows[root.current].section;
      if (key === Qt.Key_Down || key === Qt.Key_J || key === Qt.Key_Tab)
        root.move(1);
      else if (key === Qt.Key_Up || key === Qt.Key_K || key === Qt.Key_Backtab)
        root.move(-1);
      else if (key === Qt.Key_Right || key === Qt.Key_L)
        root.step(section, 1);
      else if (key === Qt.Key_Left || key === Qt.Key_H)
        root.step(section, -1);
      else if (key === Qt.Key_M)
        root.toggleMute(section);
      else if (key === Qt.Key_Return || key === Qt.Key_Enter || key === Qt.Key_Space)
        root.activate(root.current);
      else {
        // Esc and the rest reach the popup layer.
        event.accepted = false;
        return;
      }
      event.accepted = true;
    }

    Column {
      id: list

      width: parent.width

      Repeater {
        model: root.rows

        Column {
          id: entry

          readonly property var audio: root.audioOf(modelData.section)
          required property int index
          readonly property bool input: modelData.section === "input"
          required property var modelData
          readonly property bool volumeRow: modelData.id < 0

          width: list.width

          Text {
            bottomPadding: 4
            color: Style.inactive
            font.family: Style.fontFamily
            font.pixelSize: Style.fontSize
            leftPadding: 10
            text: entry.modelData.header
            textFormat: Text.PlainText
            topPadding: entry.input ? 10 : 0
            visible: entry.volumeRow
          }
          Rectangle {
            id: row

            Accessible.name: entry.volumeRow ? entry.modelData.header + " volume" : entry.modelData.label
            Accessible.role: entry.volumeRow ? Accessible.Slider : Accessible.MenuItem
            color: root.current === entry.index ? Style.surface : "transparent"
            implicitHeight: 34
            width: list.width

            Accessible.onPressAction: root.activate(entry.index)

            MouseArea {
              property real wheelRemainder: 0

              anchors.fill: parent
              hoverEnabled: true

              onClicked: root.activate(entry.index)
              onEntered: root.current = entry.index
              onWheel: wheel => {
                const result = AudioLogic.wheelSteps(wheelRemainder, wheel.angleDelta.y);
                wheelRemainder = result.remainder;
                if (result.steps)
                  root.step(entry.modelData.section, result.steps);
              }
            }
            // Device rows: a check for the default device, then its name.
            Text {
              anchors.verticalCenter: parent.verticalCenter
              color: Style.accent
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: !entry.volumeRow && root.isDefault(entry.modelData) ? "\uf00c" : ""
              textFormat: Text.PlainText
              x: 10
            }
            Text {
              anchors.left: parent.left
              anchors.leftMargin: 40
              anchors.right: parent.right
              anchors.rightMargin: 10
              anchors.verticalCenter: parent.verticalCenter
              color: root.isDefault(entry.modelData) ? Style.accent : Style.text
              elide: Text.ElideRight
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: entry.modelData.label
              textFormat: Text.PlainText
              visible: !entry.volumeRow
            }
            // Volume rows: mute icon, slider, and percentage.
            Text {
              anchors.verticalCenter: parent.verticalCenter
              color: entry.audio && entry.audio.muted ? Style.red : Style.text
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: entry.input ? AudioLogic.micIcon(entry.audio ? entry.audio.muted : false) : AudioLogic.audioIcon(entry.audio ? entry.audio.volume : 0, entry.audio ? entry.audio.muted : false, false)
              textFormat: Text.PlainText
              visible: entry.volumeRow
              x: 10
            }
            Text {
              anchors.left: parent.left
              anchors.leftMargin: 40
              anchors.verticalCenter: parent.verticalCenter
              color: Style.inactive
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: "No device"
              textFormat: Text.PlainText
              visible: entry.volumeRow && !entry.audio
            }
            Item {
              id: slider

              anchors.left: parent.left
              anchors.leftMargin: 40
              anchors.right: percent.left
              anchors.rightMargin: 10
              anchors.verticalCenter: parent.verticalCenter
              height: parent.height
              visible: entry.volumeRow && !!entry.audio

              Rectangle {
                anchors.verticalCenter: parent.verticalCenter
                color: Style.inactive
                height: 4
                width: parent.width
              }
              Rectangle {
                anchors.verticalCenter: parent.verticalCenter
                color: entry.audio && entry.audio.muted ? Style.red : Style.accent
                height: 4
                width: parent.width * (entry.audio ? Math.max(0, Math.min(1, entry.audio.volume)) : 0)
              }
              MouseArea {
                function set(x: real): void {
                  root.setVolume(entry.modelData.section, x / width);
                }

                anchors.fill: parent
                preventStealing: true

                onPositionChanged: mouse => set(mouse.x)
                onPressed: mouse => {
                  root.current = entry.index;
                  set(mouse.x);
                }
              }
            }
            Text {
              id: percent

              anchors.right: parent.right
              anchors.rightMargin: 10
              anchors.verticalCenter: parent.verticalCenter
              color: Style.text
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              horizontalAlignment: Text.AlignRight
              text: entry.audio ? Math.round(entry.audio.volume * 100) + "%" : ""
              textFormat: Text.PlainText
              visible: entry.volumeRow
              width: 48
            }
          }
        }
      }
    }
  }
}
