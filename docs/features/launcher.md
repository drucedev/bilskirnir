# Launcher

Requires `niri msg` or `hyprctl` to launch apps, Ghostty for terminal entries
and `wl-copy` to copy calculation results.

Alt + Space, bound in the compositor, runs `qs -c bilskirnir ipc call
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
