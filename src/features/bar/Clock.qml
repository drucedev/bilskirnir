import QtQuick
import Quickshell
import "../../../generated/features/bar/Clock.mjs" as ClockLogic
import "../../ui"

BarButton {
  id: root

  property bool alternate: false
  property date date: clock.date

  text: date.toLocaleString(Qt.locale("en_US"), ClockLogic.clockFormat(date, alternate))

  onClicked: button => {
    if (button === Qt.LeftButton)
      root.alternate = !root.alternate;
  }

  SystemClock {
    id: clock

    precision: SystemClock.Minutes
  }
}
