import QtQuick
import "../common"
import "BarLogic.mjs" as Logic

// A popup card under a bar button; declare it inside the bar's PopupLayer.
// Content gets keyboard focus when the popup opens; give the item that should
// handle keys `focus: true`. Unhandled keys such as Esc reach the layer.
FocusScope {
  id: root

  property real anchorCenter: 0

  // The bar button the card centres under; it lives in the bar window.
  required property Item anchorItem
  default property alias content: column.data
  required property string name
  readonly property bool open: Popups.isOpen(output, name)
  // The output of the PopupLayer holding this card.
  required property string output
  property int padding: 12

  function placeUnderAnchor(): void {
    // The bar spans its output, so bar coordinates are screen coordinates.
    anchorCenter = anchorItem.mapToItem(null, anchorItem.width / 2, 0).x;
  }

  focus: open
  implicitHeight: column.implicitHeight + 2 * padding
  implicitWidth: column.implicitWidth + 2 * padding
  visible: open
  x: Logic.popupX(anchorCenter, width, parent ? parent.width : width, 8)
  y: Style.barHeight + 6

  Component.onCompleted: Popups.declare(name)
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
    radius: 10
  }
  // Clicks on the card must not fall through to the layer's dismiss area.
  MouseArea {
    anchors.fill: parent
  }
  Column {
    id: column

    spacing: 2
    x: root.padding
    y: root.padding
  }
}
