# Bilskirnir

Thor's Quickshell desktop shell: one config holding the desktop components.

## Language

**Bilskirnir**:
The whole shell, one Quickshell config started with `qs -c bilskirnir`.
_Avoid_: bar (for the whole project), Quattro

**Component**:
One user-facing piece of Bilskirnir, such as the bar.
_Avoid_: module, widget

**Bar**:
The top status-bar component, one panel per selected output.
_Avoid_: panel, Waybar

**Checkout**:
The git clone in `~/.config/quickshell/bilskirnir`; it is also the live config.
_Avoid_: install dir

**Local config**:
The optional, untracked `local.json` in the checkout holding per-machine settings.
_Avoid_: settings file, user config

**Popup**:
A card opened under a bar button, or centred on the focused output over IPC; at most one is open.
_Avoid_: panel, menu (for the card itself), dropdown

**Launcher**:
The `launcher` popup that finds and starts desktop entries and works out calculations; a key binding opens it.
_Avoid_: app menu, Fuzzel (the launcher it replaced)

**Wallpaper picker**:
The `wallpaper` popup that sets the wallpaper from a thumbnail grid; a key binding opens it.
_Avoid_: wallpaper menu, wallpaper-pick (the Fuzzel script it replaced)

**Agent**:
A coding assistant whose CLI is signed in to a subscription on this machine; the `agents` popup shows its limits.
_Avoid_: provider, model

**Limit**:
A share of an agent's subscription that resets after a fixed window, such as the session or the week.
_Avoid_: quota, usage (for the window itself)

**Popup layer**:
The transparent overlay on each output while a popup is open; it closes the popup on outside clicks and takes the keyboard.
_Avoid_: backdrop, scrim
