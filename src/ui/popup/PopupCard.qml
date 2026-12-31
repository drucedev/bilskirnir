import QtQuick
import "../../../generated/ui/popup/Popup.mjs" as PopupLogic
import "../../theme"

// A popup card under a bar button, or centred when a key binding opens it;
// declare it inside the output's PopupLayer.
// Content gets keyboard focus when the popup opens; give the item that should
// handle keys `focus: true`. Unhandled keys such as Esc reach the layer.
// Centred cards scale their content by `zoom`; size content for the bar.
FocusScope {
  id: root

  property real anchorCenter: 0

  // The bar button the card centres under; it lives in the bar window. Cards
  // only a key binding opens, like the launcher, have none.
  property Item anchorItem: null
  default property alias content: column.data
  required property string name
  readonly property bool open: Popups.isOpen(output, name)
  // The output of the PopupLayer holding this card.
  required property string output
  property int padding: 12
  readonly property real screenHeight: parent ? parent.height : height
  readonly property real screenWidth: parent ? parent.width : width
  // Content scale: key-binding popups are larger, like a launcher.
  readonly property real zoom: Popups.centered ? 1.5 : 1

  function placeUnderAnchor(): void {
    // The bar spans its output, so bar coordinates are screen coordinates.
    anchorCenter = anchorItem ? anchorItem.mapToItem(null, anchorItem.width / 2, 0).x : screenWidth / 2;
  }

  focus: open
  implicitHeight: Math.round((column.implicitHeight + 2 * padding) * zoom)
  implicitWidth: Math.round((column.implicitWidth + 2 * padding) * zoom)
  visible: open
  x: PopupLogic.popupX(Popups.centered ? screenWidth / 2 : anchorCenter, width, screenWidth, 8)
  y: Popups.centered ? Math.max(Style.barHeight + 6, Math.round((screenHeight - height) / 2)) : Style.barHeight + 6

  Component.onCompleted: Popups.declare(name, output)
  onOpenChanged: {
    if (open) {
      placeUnderAnchor();
      forceActiveFocus();
    }
  }

  Rectangle {
    anchors.fill: parent
    border.color: Style.surface
    border.width: 1
    color: Style.base
  }
  // Clicks on the card must not fall through to the layer's dismiss area.
  MouseArea {
    anchors.fill: parent
  }
  Column {
    id: column

    scale: root.zoom
    spacing: 2
    transformOrigin: Item.TopLeft
    x: root.padding * root.zoom
    y: root.padding * root.zoom
  }
}
