pragma Singleton
import Quickshell
import "BarLogic.mjs" as Logic

// The compositor this session runs, fixed at startup.
Singleton {
  readonly property string name: Logic.compositor(Quickshell.env("NIRI_SOCKET"), Quickshell.env("HYPRLAND_INSTANCE_SIGNATURE"))
}
