# Shell architecture

Quickshell loads `shell.qml`. The entry point enables QApplication for tray menus
and loads `src/shell/Shell.qml`, which selects the compositor, reads `local.json`,
owns shared agent usage and handles popup IPC.

| Source | Responsibility |
| --- | --- |
| [Bar](features/bar.md) | Layout, clock, workspaces, focused app and tray |
| [Agents](features/agents.md), [audio](features/audio.md), [network](features/network.md), [power](features/power.md) | Each feature owns its button, popup and logic |
| [Launcher](features/launcher.md), [wallpaper picker](features/wallpaper.md) | Keyboard-driven features independent of bar visibility |
| `src/compositor/` | Detect the session and translate Niri and Hyprland events into workspace and window state |
| `src/ui/` | Shared button and popup primitives |
| `src/theme/` | Colours and sizing |

Keep TypeScript beside the QML that uses it. The [build](development.md)
mirrors these modules under `generated/`. Features are composed directly in
QML, without plugin registration.

## Outputs and popups

`DesktopPopups.qml` provides one layer with the launcher and wallpaper picker
on each screen. On outputs selected for a bar, the shell adds four more cards
to that layer, anchored to the corresponding buttons exposed by `Bar.qml`.

Popups open under their bar button, one at a time. While one is open, a
transparent popup layer covers every output (below the bar where there is one):
a click there, or Esc, closes it, and bar buttons still work and switch popups.
The output showing the popup takes the keyboard. A key binding can open one
centred on the focused output and 1.5x larger with `qs -c bilskirnir ipc call
popup toggle <name>` (`close` closes it); unknown names are rejected. Bar popups
open on the focused output when it has a bar, else on the first bar output. Placement, focus, and outside clicks on the real
compositor need a live check.

## Compositor and updates

The compositor is picked at startup: Niri when `NIRI_SOCKET` is set, else Hyprland
when `HYPRLAND_INSTANCE_SIGNATURE` is. With neither, the bar logs a warning and
shows no workspaces. Niri uses a reconnecting event stream for workspaces and
windows, and a separate action socket. Hyprland's event socket, also reconnecting,
only says that something changed; the bar then reads the workspaces and focused
window from the request socket. It needs Hyprland 0.57+, which is configured in Lua
and takes Lua dispatches. Quickshell's own Hyprland module (0.3.2) is not used: with
a workspace rule's `default_name` set, it loses track of the focused workspace, and
activating a workspace creates a new one. Audio,
network icons, and tray contents update through native services. The clock ticks
once a minute; `nmcli` runs only to fetch a hovered network tooltip, and Wi-Fi
scans only while the network popup is open. Agent limits are the only network
requests the bar makes itself. There is no
plugin framework, background command polling, or additional daemon.
