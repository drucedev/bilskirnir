# Development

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
`.mjs` under `generated/`; it is committed because the checkout is the live
config, and `make check` fails when it is out of date. Node runs tests and
scripts directly. The QML build targets ES2017, the library Qt's engine provides.
The live bar reloads edited QML but keeps the `.mjs` it first loaded, so restart
it after logic changes: stop the `quickshell` process, then
[start it through the compositor](#running).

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

The test suite needs Node.js, `git`, and `qs`. Node tests the installer and the
same JavaScript that Quickshell runs. The `#logic/*` imports in `package.json`
resolve to `src/*.mts` for type checking and `generated/*.mjs` at runtime.
No package installation is needed. Offscreen Quickshell exercises the
clock, audio, and tray components against stand-in objects, and drives
Niri and Hyprland IPC through temporary Unix sockets. It does not change startup settings.
Network services, tooltips, launcher commands, the popup layer, real device signals,
popup placement/submenu rendering, per-monitor `local.json` selection, and monitor hotplug need a live desktop check.

`make test-hyprland` runs the shell in a real Hyprland with two virtual monitors and
checks workspaces, focus, launching, popup output, a restart, launching with no bars, and Log out. It is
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
