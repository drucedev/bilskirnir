# Bar

Bilskirnir's bar is a lightweight, Omarchy Quattro-inspired status bar:
a 36px top bar on every output (or those listed in `local.json`), Catppuccin Mocha at 92%
background opacity, and JetBrainsMono Nerd Font. It requires Quickshell 0.3.x
with Networking, PipeWire, and SystemTray support and Qt 6.8+ for windowed
popups (provided by NixOS here), NetworkManager's `nmcli`, Ghostty, `niri msg` or
`hyprctl` (launcher and power menu), `wl-copy` (launcher calculations),
`find` and `awww` (wallpaper picker), and, for the power menu, `swaylock` and
`systemctl`.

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
- Audio: left-click toggles the audio popup, middle-click mutes output,
  right-click mutes the microphone, and scroll changes output volume in 5% steps,
  capped at 100%. Muted output is red, an open popup mauve; a muted microphone
  adds a red crossed-out mic. Hover shows volume and microphone mute.
  The popup has Output and Input sections: a volume row (mute icon, slider,
  percentage) and the PipeWire devices, with a check on the default. Arrows or
  j/k move, Left/Right or h/l change the selected section's volume, m mutes it,
  and Enter or Space mutes on a volume row or makes a device the default. Clicks
  and scrolling work on the same rows. `ipc call popup toggle audio` opens it
  centred.
- Agents: the coding agents signed in to a subscription on this machine, Claude Code
  (`~/.claude/.credentials.json`) and Codex (`~/.codex/auth.json`). Hover shows the
  share of each limit used; the icon is red once one reaches 90%. Left-click toggles
  the agents popup (mauve while open): each agent's plan and, per limit, a meter, the
  share used, and the time until it resets. API-key sign-ins have no limits and are
  not listed. Limits come from the usage endpoints the CLIs themselves use, which are
  undocumented, every 15 minutes and on opening the popup when older than three.
  While Claude Code's sign-in is missing or lapsed, pi's Claude sign-in
  (`~/.pi/agent/auth.json`) stands in; the two are assumed to be the same account.
  The bar only reads the sign-ins: once none is valid it keeps the last limits with a
  note until a CLI runs and renews its own. `ipc call popup toggle agents` opens it centred.
- Network: wired/Wi-Fi/disconnected icon and signal strength, preferring connected
  wired devices when both are up. With no wired link, disabled Wi-Fi shows a red
  Wi-Fi-off icon. Hover fetches the interface's IP address and, on wired, shows
  the Wi-Fi state; a hardware rfkill block is named in the tooltip. Left-click
  toggles the network popup (mauve while open): a connected wired device, a Wi-Fi
  switch, and the named networks in range, connected first, then saved ones, then
  by signal, with a lock on secured ones. The Wi-Fi device scans only while the
  popup is open, and the list scrolls past eight networks. Arrows or j/k move;
  Enter, Space, or a click toggles Wi-Fi, disconnects the connected network,
  joins a saved or open one, or asks for a new network's password in a field
  below the list (Enter joins, Esc cancels). A rejected password asks again;
  other failures show a message. Delete, f, or right-click forgets a saved
  network on the second press within four seconds. Enterprise (802.1X) networks
  are not joined here; the popup points to `nmtui`.
- Power: left-click toggles the power menu; hover or an open menu turns the icon red.
  The menu offers Lock, Suspend (locks first), Log out, Restart, and Power off.
  Arrows or j/k move, Enter or Space activates, and each row's letter
  (l, s, o, r, p) runs it directly. Restart and Power off need a second
  activation within four seconds; moving the selection cancels it. Holding Alt
  turns Restart into a reboot to firmware setup. Super + Alt + Space runs
  `qs -c bilskirnir ipc call popup toggle power`, which opens it centred.

Launcher: Alt + Space, bound in the compositor, runs `qs -c bilskirnir ipc call
popup toggle launcher`. It opens centred on the focused output, also one
without a bar, and lists visible desktop entries with icons and generic names.
Typing filters them fzf-style over name, generic name, desktop ID, and keywords;
space-separated terms must all match. Results rank by match, then launch count,
then name; an empty search lists the most launched first. Up/Down, Tab/Shift+Tab,
or Ctrl+N/P/J/K move, Enter or a click launches, and Esc closes. Apps start
through the compositor, so they get its environment instead of the Nix-wrapped
Quickshell's and outlive the bar. On Hyprland that is `hyprctl dispatch` with
`hl.dsp.exec_cmd`, which takes a shell command, so each argument is quoted. On Niri
it is `niri msg action spawn`, which also gives each app its own systemd scope. There
a shell waits on each app, since Niri's spawn helper exits at once and would kill
apps that die with their parent, such as Nix FHS wrappers using `bwrap --die-with-parent` (Discord).
Terminal=true entries run in `ghostty -e`. Launch counts live in Quickshell's state directory for this
shell (`launches`, one `id|count` per line).

Typing a calculation in the launcher puts its result first, above any matching apps;
Enter or a click copies it with `wl-copy`. It takes `+ - * / ^`, `×`, `÷`, `x`,
parentheses, and negative numbers. Decimals may use a point or a comma, results
always a point; there are no thousands separators. Whole numbers are exact below
2^53; other results round to 12 significant digits. Plain numbers, unfinished
input, and division by zero show no result.

Wallpaper picker: Super + Alt + W runs `qs -c bilskirnir ipc call popup
toggle wallpaper`. It opens centred on the focused output, like the launcher, and
shows a three-column thumbnail grid of the JPEG, PNG, WebP, and GIF images under
`~/Pictures/walls` (subdirectories included, sorted by path), listed with `find`
on each open. The image `awww query` reports is checked and selected first; the
grid scrolls past three rows. Arrows or hjkl move (sideways wraps), Tab and
Shift+Tab step, and Enter, Space, or a click runs `awww img` on it for every
output and closes the picker.

Popups open under their bar button, one at a time. While one is open, a
transparent popup layer covers every output (below the bar where there is one):
a click there, or Esc, closes it, and bar buttons still work and switch popups.
The output showing the popup takes the keyboard. A key binding can open one
centred on the focused output and 1.5x larger with `qs -c bilskirnir ipc call
popup toggle <name>` (`close` closes it); unknown names are rejected. Bar popups
open on the focused output when it has a bar, else on the first bar output. Placement, focus, and outside clicks on the real
compositor need a live check.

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

## Running

Your compositor starts `qs --no-duplicate -c bilskirnir` at login. On Niri, use
`spawn-at-startup "qs" "--no-duplicate" "-c" "bilskirnir"`; on Hyprland, call
`hl.exec_cmd("qs --no-duplicate -c bilskirnir")` from `hl.on("hyprland.start", …)`.
Config reloads do not run startup commands; to start the bar in an existing session:

```sh
niri msg action spawn -- qs --no-duplicate -c bilskirnir              # Niri
hyprctl dispatch 'hl.dsp.exec_cmd("qs --no-duplicate -c bilskirnir")' # Hyprland
```

For a foreground development run, use `qs --no-duplicate -c bilskirnir` (Ctrl+C
stops that process), or `qs --no-duplicate -p <checkout>` for another checkout.
Quickshell reloads edited files, including `local.json`. A bar disappears when
its output is disconnected and returns when it reconnects.

## Validation

```sh
make check
make test
```

The test suite needs Node.js, `git`, and `qs`. It tests the compiled logic module QML imports and the installer, loads the
clock, audio, and tray components offscreen against stand-in objects, and drives
Niri and Hyprland IPC through temporary Unix sockets. It does not change startup settings.
Network services, tooltips, launcher commands, the popup layer, real device signals,
popup placement/submenu rendering, `local.json` output selection, and monitor hotplug need a live desktop check.

`make test-hyprland` runs the shell in a real Hyprland with two virtual monitors and
checks workspaces, focus, launching, popup output, a bar restart, and Log out. It is
separate from `make test` because it needs Nix and a GPU with a Mesa driver, and
downloads Hyprland on first use. The sandbox cannot reach your session; it prints
where it leaves logs and a screenshot. Pointer input, real monitors, and the lock
screen still need a live check.

`make check` runs Qt's qmlformat and qmllint, Biome, the TypeScript compiler
(including a check that the compiled `.mjs` matches its source), and the
ShellCheck and shfmt checks. Lint warnings fail the check; the only inline exemptions document
Quickshell's runtime-selected PanelWindow backend and opaque ObjectModel
metadata. QML fixtures are linted beside copies of the production components,
matching how the tests load them.
