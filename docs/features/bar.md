# Bar

Bilskirnir's bar is a lightweight, Omarchy Quattro-inspired status bar:
a 36px top bar on every output (or those listed in `local.json`), Catppuccin Mocha at 92%
background opacity, and JetBrainsMono Nerd Font. It requires Quickshell 0.3.x
with SystemTray support and Qt 6.8+ for windowed popups.

- Left: workspaces from all outputs; click to focus, hover for the name. Each shows
  the number `Mod+1` to `Mod+9` use. Niri numbers them per output, so they are
  ordered by output and numbering restarts on each. Hyprland numbers them across
  outputs, so they are in number order, then any unnumbered ones by name; special
  workspaces are hidden.
  The focused workspace is mauve. The focused application's name follows the
  workspaces: its desktop entry name, otherwise its app ID, otherwise its window
  title. Hover shows the window title when that differs. The name hides when no
  window is focused.
- Center: English weekday and 24-hour time; left-click toggles to English date, ISO
  week, and year. No clock tooltip or calendar popup.
- Right: 16px tray icons, agents, network, audio, and power. Tray icons support
  primary/middle activation, context menus (including submenus), and scrolling.

See [agents](agents.md), [network](network.md), [audio](audio.md) and
[power](power.md) for the controls on the right. The [launcher](launcher.md)
and [wallpaper picker](wallpaper.md) also work on outputs without a bar.
