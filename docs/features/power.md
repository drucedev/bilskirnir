# Power

Requires `swaylock`, `systemctl` and either `niri msg` or `hyprctl`.

Left-click toggles the power menu; hover or an open menu turns the icon red.
The menu offers Lock, Suspend (locks first), Log out, Restart, and Power off.
Arrows or j/k move, Enter or Space activates, and each row's letter
(l, s, o, r, p) runs it directly. Restart and Power off need a second
activation within four seconds; moving the selection cancels it. Holding Alt
turns Restart into a reboot to firmware setup. Super + Alt + Space runs
`qs -c bilskirnir ipc call popup toggle power`, which opens it centred.
