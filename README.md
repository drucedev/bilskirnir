# Bilskirnir

Thor's Quickshell desktop shell, named after Thor's hall. It currently holds
one component, a top [bar](docs/bar.md) for Niri and Hyprland. This is a personal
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

```sh
direnv allow   # or: nix develop
make build     # compile TypeScript logic (*.mts) to the *.mjs QML runs
make watch     # rebuild on save; restart the live bar to load new logic
make check     # lint, type-check, and verify formatting without editing files
make fmt       # apply QML, shell, and TypeScript formatting
make test      # build, then run the Node and offscreen Quickshell tests
make test-hyprland  # run the shell in a real, sandboxed Hyprland
```

Logic, tests, and scripts are TypeScript (`.mts`). QML imports the compiled
`.mjs` beside each source; it is committed because the checkout is the live
config, and `make check` fails when it is out of date. Node runs tests and
scripts directly. The QML build targets ES2017, the library Qt's engine provides.
The live bar reloads edited QML but keeps the `.mjs` it first loaded, so restart
it after logic changes: stop the `quickshell` process, then
[start it through the compositor](docs/bar.md#running).

`make lint` and `make fmt-check` run the two static checks separately. Qt's
`qmlformat`, `qmllint`, and `qmlls`, TypeScript, Biome, ShellCheck, and shfmt
come from the dev shell, which also links Node's type declarations into the
ignored `node_modules`; the runtime `qs` comes from the system. Outside Nix, put
these tools on PATH, provide `@types/node` in `node_modules`, and set
`BILSKIRNIR_QML_IMPORT_PATH` to the colon-separated Qt and Quickshell QML import
directories.

To opt into the pre-commit hook, run `git config --local core.hooksPath .githooks`
from the checkout. Commit from the dev shell (or with the same tools and import
paths available). The hook runs only when a commit touches QML, shell, TypeScript, JSON, `qmldir`, or the
Qt tool settings. It checks the staged snapshot, formats only changed files, lints
and type-checks all staged files (both are cross-file), and never rewrites anything.

For editor support, use `qmlls` from the same Qt version. Create an empty
`.qmlls.ini` beside `shell.qml` if it is absent, then run Quickshell so it can
populate the machine-specific paths; the file is ignored by Git.

See [docs/bar.md](docs/bar.md) for validation coverage.
