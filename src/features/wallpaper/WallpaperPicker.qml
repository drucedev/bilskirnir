pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
import "../../../generated/features/wallpaper/Wallpaper.mjs" as WallpaperLogic
import "../../theme"
import "../../ui/popup"

// The wallpaper picker, opened centred by a key binding: a thumbnail grid of
// the images under `directory`, listed afresh on each open. Arrows or hjkl
// move, Enter, Space, or a click sets the wallpaper on every output with awww.
// A check marks the wallpaper awww shows now.
PopupCard {
  id: root

  readonly property int cellHeight: 90
  readonly property int cellWidth: 160
  readonly property int columns: 3
  property int current: 0
  property string directory: Quickshell.env("HOME") + "/Pictures/walls"
  // Runs a command; a test replaces it.
  property var execute: command => Quickshell.execDetached(command)
  property var files: []
  property bool loaded: false
  // Whether the selection moved since opening, so late results keep it.
  property bool moved: false
  // Reports what awww shows; a test replaces it.
  property var queryCommand: ["awww", "query"]
  readonly property int rowHeight: cellHeight + 26
  property var shown: []

  function apply(index: int): void {
    const file = files[index];
    if (file === undefined)
      return;
    Popups.close();
    execute(["awww", "img", directory + "/" + file]);
  }
  function isShown(file: string): bool {
    return shown.includes(directory + "/" + file);
  }
  function pickShown(): void {
    if (moved)
      return;
    const index = files.findIndex(file => isShown(file));
    current = Math.max(0, index);
  }
  function step(dx: int, dy: int): void {
    moved = true;
    current = WallpaperLogic.gridStep(current, dx, dy, files.length, columns);
  }

  name: "wallpaper"

  onCurrentChanged: {
    // Keep the selected row inside the scrolled grid.
    const top = Math.floor(current / columns) * rowHeight;
    if (top < scroller.contentY)
      scroller.contentY = top;
    else if (top + rowHeight > scroller.contentY + scroller.height)
      scroller.contentY = top + rowHeight - scroller.height;
  }
  onOpenChanged: {
    if (!open)
      return;
    moved = false;
    scroller.contentY = 0;
    list.running = true;
    query.running = true;
  }

  Process {
    id: list

    command: ["find", root.directory, "-type", "f", "(", "-iname", "*.jpg", "-o", "-iname", "*.jpeg", "-o", "-iname", "*.png", "-o", "-iname", "*.webp", "-o", "-iname", "*.gif", ")", "-printf", "%P\\n"]

    stdout: StdioCollector {
      id: listed
    }

    onExited: {
      root.files = WallpaperLogic.wallpaperFiles(listed.text);
      root.loaded = true;
      root.pickShown();
    }
  }
  Process {
    id: query

    command: root.queryCommand

    stdout: StdioCollector {
      id: queried
    }

    onExited: {
      root.shown = WallpaperLogic.awwwImages(queried.text);
      root.pickShown();
    }
  }
  Item {
    focus: true
    implicitHeight: content.implicitHeight
    implicitWidth: root.columns * root.cellWidth + (root.columns - 1) * 8

    Keys.onPressed: event => {
      const key = event.key;
      if (key === Qt.Key_Left || key === Qt.Key_H || key === Qt.Key_Backtab)
        root.step(-1, 0);
      else if (key === Qt.Key_Right || key === Qt.Key_L || key === Qt.Key_Tab)
        root.step(1, 0);
      else if (key === Qt.Key_Up || key === Qt.Key_K)
        root.step(0, -1);
      else if (key === Qt.Key_Down || key === Qt.Key_J)
        root.step(0, 1);
      else if (key === Qt.Key_Return || key === Qt.Key_Enter || key === Qt.Key_Space)
        root.apply(root.current);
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
        color: Style.inactive
        font.family: Style.fontFamily
        font.pixelSize: Style.fontSize
        text: root.loaded ? "No images in " + root.directory : "Loading…"
        textFormat: Text.PlainText
        visible: root.files.length === 0
        width: parent.width
        wrapMode: Text.Wrap
      }
      Flickable {
        id: scroller

        boundsBehavior: Flickable.StopAtBounds
        clip: true
        contentHeight: grid.implicitHeight
        height: Math.min(grid.implicitHeight, 3 * root.rowHeight)
        interactive: contentHeight > height
        visible: root.files.length > 0
        width: parent.width

        Grid {
          id: grid

          columnSpacing: 8
          columns: root.columns

          Repeater {
            model: root.files

            Item {
              id: cell

              required property int index
              required property string modelData
              readonly property bool selected: root.current === index

              Accessible.name: modelData
              Accessible.role: Accessible.ListItem
              implicitHeight: root.rowHeight
              implicitWidth: root.cellWidth

              Accessible.onPressAction: root.apply(index)

              Rectangle {
                id: frame

                border.color: cell.selected ? Style.accent : Style.surface
                border.width: 2
                color: Style.surface
                height: root.cellHeight
                width: root.cellWidth

                Image {
                  anchors.fill: parent
                  anchors.margins: 2
                  asynchronous: true
                  fillMode: Image.PreserveAspectCrop
                  mipmap: true
                  source: WallpaperLogic.fileUrl(root.directory + "/" + cell.modelData)
                  // Room for the 1.5x key-binding scale.
                  sourceSize: Qt.size(root.cellWidth * 3, root.cellHeight * 3)
                }
                Rectangle {
                  anchors.right: parent.right
                  anchors.top: parent.top
                  color: Style.accent
                  height: 22
                  visible: root.isShown(cell.modelData)
                  width: 22

                  Text {
                    anchors.centerIn: parent
                    color: Style.base
                    font.family: Style.fontFamily
                    font.pixelSize: Style.fontSize - 2
                    text: "\uf00c"
                    textFormat: Text.PlainText
                  }
                }
              }
              Text {
                anchors.top: frame.bottom
                anchors.topMargin: 4
                color: cell.selected ? Style.accent : Style.text
                elide: Text.ElideMiddle
                font.family: Style.fontFamily
                font.pixelSize: Style.fontSize - 2
                horizontalAlignment: Text.AlignHCenter
                text: cell.modelData
                textFormat: Text.PlainText
                width: root.cellWidth
              }
              MouseArea {
                anchors.fill: parent
                hoverEnabled: true

                onClicked: root.apply(cell.index)
                onEntered: {
                  root.moved = true;
                  root.current = cell.index;
                }
              }
            }
          }
        }
      }
    }
  }
}
