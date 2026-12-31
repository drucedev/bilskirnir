# Bilskirnir

Thor's Quickshell desktop shell for Niri and Hyprland, with a [bar](docs/features/bar.md),
[launcher](docs/features/launcher.md) and [wallpaper picker](docs/features/wallpaper.md). This is a personal
configuration, public so others can read or copy it.

## Install

Requires Quickshell 0.3.x, Qt 6.8+, and Niri or Hyprland 0.57+; the installer
lists any other missing dependency.

```sh
curl -fsSL https://raw.githubusercontent.com/drucedev/bilskirnir/main/install.sh | sh
```

This clones the repository into `~/.config/quickshell/bilskirnir` (honouring
`XDG_CONFIG_HOME`). Then start it from your compositor's autostart:

```sh
qs --no-duplicate -c bilskirnir
```

## Upgrade

The checkout is the live config, so pull it, or re-run the installer, which
fast-forwards an existing checkout:

```sh
git -C ~/.config/quickshell/bilskirnir pull --ff-only
```

Quickshell reloads changed files, so local edits apply the same way.

## Configure

By default a bar appears on every output. To pick outputs on one machine,
create the untracked `local.json` in the checkout:

```json
{ "outputs": ["DP-5"] }
```

Output names come from `niri msg outputs` or `hyprctl monitors`. An invalid file
logs a warning and falls back to every output.

## Develop

See the [architecture and feature guide](docs/architecture.md) for where each
feature lives and [development guide](docs/development.md) for setup, building,
running and testing. In the Nix dev shell, run `make check` and `make test`.
