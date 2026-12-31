pragma Singleton
import Quickshell
import "../../generated/compositor/Compositor.mjs" as CompositorLogic

// The compositor this session runs, fixed at startup.
Singleton {
  readonly property string name: CompositorLogic.compositor(Quickshell.env("NIRI_SOCKET"), Quickshell.env("HYPRLAND_INSTANCE_SIGNATURE"))
}
