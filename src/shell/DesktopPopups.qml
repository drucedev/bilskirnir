pragma ComponentBehavior: Bound
import "../features/launcher"
import "../features/wallpaper"
import "../ui/popup"

PopupLayer {
  id: root

  Launcher {
    output: root.output
  }
  WallpaperPicker {
    output: root.output
  }
}
