pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
import Quickshell.Widgets
import "../../../generated/features/launcher/Calculator.mjs" as CalculatorLogic
import "../../../generated/features/launcher/LaunchCommand.mjs" as LaunchCommandLogic
import "../../../generated/features/launcher/LaunchHistory.mjs" as LaunchHistoryLogic
import "../../../generated/features/launcher/Search.mjs" as SearchLogic
import "../../compositor"
import "../../theme"
import "../../ui/popup"

// The app launcher, opened centred by a key binding. Typing filters desktop
// entries fzf-style; Up/Down, Tab/Shift+Tab, or Ctrl+N/P/J/K move; Enter
// launches. Launch counts rank results. A typed calculation puts its result
// first, and Enter copies it.
PopupCard {
  id: root

  // Desktop entries; a test replaces them with stand-ins. The qmltypes leave
  // ObjectModel untyped, so qmllint cannot see `values`.
  property var apps: DesktopEntries.applications.values // qmllint disable missing-property
  readonly property string calculation: CalculatorLogic.calculate(search.text)
  property var counts: ({})
  // Where launch counts are kept, one `id|count` per line.
  property string countsPath: Quickshell.statePath("launches")
  property int current: 0
  // Runs a command; a test replaces it.
  property var execute: command => Quickshell.execDetached(command)
  // The last pointer position over the rows; hover selects only when it moves,
  // not when rows rebuild under a resting pointer while typing.
  property point pointer: Qt.point(-1, -1)
  // Only the calculation's row has no id.
  readonly property var results: (calculation ? [
      {
        id: "",
        name: "= " + calculation,
        genericName: "Copy result",
        icon: ""
      }
    ] : []).concat(SearchLogic.launcherResults(apps, search.text, counts))

  function launch(index: int): void {
    const row = results[index];
    if (row && row.id === "") {
      const copy = ["wl-copy", "--", calculation];
      Popups.close();
      execute(copy);
      return;
    }
    const entry = row ? apps.find(app => app && app.id === row.id) : null;
    if (!entry || entry.command.length === 0)
      return;
    counts = LaunchHistoryLogic.countLaunch(counts, entry.id);
    store.setText(LaunchHistoryLogic.formatLaunchCounts(counts));
    Popups.close();
    execute(LaunchCommandLogic.launchCommand(entry.command, entry.workingDirectory, entry.runInTerminal, Compositor.name));
  }
  function move(delta: int): void {
    if (results.length > 0)
      current = (current + delta + results.length) % results.length;
  }

  name: "launcher"

  onCurrentChanged: {
    // Keep the selected row inside the scrolled list.
    const top = current * 34;
    if (top < scroller.contentY)
      scroller.contentY = top;
    else if (top + 34 > scroller.contentY + scroller.height)
      scroller.contentY = top + 34 - scroller.height;
  }
  onOpenChanged: {
    search.text = "";
    current = 0;
    scroller.contentY = 0;
    if (open)
      search.forceActiveFocus();
  }
  onResultsChanged: {
    current = 0;
    scroller.contentY = 0;
  }

  // Every output's launcher watches the file, so their counts stay in step.
  FileView {
    id: store

    path: root.countsPath
    printErrors: false
    watchChanges: true

    onFileChanged: reload()
    onLoaded: root.counts = LaunchHistoryLogic.parseLaunchCounts(text())
  }
  Column {
    spacing: 8
    width: 400

    Rectangle {
      border.color: Style.accent
      border.width: 1
      color: Style.surface
      implicitHeight: 34
      width: parent.width

      Text {
        id: prompt

        anchors.verticalCenter: parent.verticalCenter
        color: Style.accent
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        text: ">"
        textFormat: Text.PlainText
        x: 10
      }
      TextInput {
        id: search

        Accessible.name: "Search applications or calculate"
        Accessible.role: Accessible.EditableText
        anchors.left: prompt.right
        anchors.leftMargin: 10
        anchors.right: parent.right
        anchors.rightMargin: 10
        anchors.verticalCenter: parent.verticalCenter
        clip: true
        color: Style.text
        focus: true
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        selectByMouse: true

        Keys.onPressed: event => {
          const key = event.key;
          const ctrl = (event.modifiers & Qt.ControlModifier) !== 0;
          if (key === Qt.Key_Down || key === Qt.Key_Tab || (ctrl && (key === Qt.Key_N || key === Qt.Key_J)))
            root.move(1);
          else if (key === Qt.Key_Up || key === Qt.Key_Backtab || (ctrl && (key === Qt.Key_P || key === Qt.Key_K)))
            root.move(-1);
          else if (key === Qt.Key_Return || key === Qt.Key_Enter)
            root.launch(root.current);
          else
            // Text editing stays with the field; Esc reaches the popup layer.
            return;
          event.accepted = true;
        }
      }
      Text {
        anchors.left: search.left
        anchors.verticalCenter: parent.verticalCenter
        color: Style.inactive
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        text: "Search apps or calculate"
        textFormat: Text.PlainText
        visible: search.text === ""
      }
    }
    Text {
      color: Style.inactive
      font.family: Style.fontFamily
      font.pixelSize: Style.fontSize
      leftPadding: 10
      text: "No matching apps"
      textFormat: Text.PlainText
      visible: root.results.length === 0
    }
    Flickable {
      id: scroller

      boundsBehavior: Flickable.StopAtBounds
      clip: true
      contentHeight: list.implicitHeight
      height: Math.min(list.implicitHeight, 10 * 34)
      interactive: contentHeight > height
      visible: root.results.length > 0
      width: parent.width

      Column {
        id: list

        width: scroller.width

        Repeater {
          model: root.results

          Rectangle {
            id: entry

            required property int index
            required property var modelData

            Accessible.name: modelData.name
            Accessible.role: Accessible.MenuItem
            color: root.current === index ? Style.surface : "transparent"
            implicitHeight: 34
            width: list.width

            Accessible.onPressAction: root.launch(index)

            MouseArea {
              anchors.fill: parent
              hoverEnabled: true

              onClicked: root.launch(entry.index)
              onPositionChanged: mouse => {
                const point = mapToItem(null, mouse.x, mouse.y);
                if (point.x === root.pointer.x && point.y === root.pointer.y)
                  return;
                root.pointer = point;
                root.current = entry.index;
              }
            }
            IconImage {
              anchors.verticalCenter: parent.verticalCenter
              implicitSize: 20
              source: visible ? Quickshell.iconPath(entry.modelData.icon, "application-x-executable") : ""
              visible: entry.modelData.id !== ""
              x: 10
            }
            Text {
              anchors.verticalCenter: parent.verticalCenter
              color: Style.accent
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              horizontalAlignment: Text.AlignHCenter
              text: "\uf1ec"
              textFormat: Text.PlainText
              visible: entry.modelData.id === ""
              width: 20
              x: 10
            }
            Text {
              id: label

              anchors.left: parent.left
              anchors.leftMargin: 40
              anchors.verticalCenter: parent.verticalCenter
              color: root.current === entry.index ? Style.accent : Style.text
              elide: Text.ElideRight
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: entry.modelData.name
              textFormat: Text.PlainText
              width: Math.min(implicitWidth, parent.width - 50)
            }
            Text {
              anchors.left: label.right
              anchors.leftMargin: 10
              anchors.right: parent.right
              anchors.rightMargin: 10
              anchors.verticalCenter: parent.verticalCenter
              color: Style.inactive
              elide: Text.ElideRight
              font.family: Style.fontFamily
              font.pixelSize: Style.fontSize
              text: entry.modelData.genericName
              textFormat: Text.PlainText
            }
          }
        }
      }
    }
  }
}
