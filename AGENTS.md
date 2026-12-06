# Project notes

Bilskirnir: a Quickshell config whose checkout is the live config dir
(`~/.config/quickshell/bilskirnir`). Quickshell loads `shell.qml`, which
imports the QML modules `bar/` (the bar, `Bar.qml` per output) and `common/`
(shared singletons). Each module has its own `qmldir`; add new modules to
`modules` in `scripts/quality.mts` and `MODULES` in `test/quickshell.test.mts`.
Keep the root for entry points and tooling config only.

- One user setting: optional, gitignored `local.json` (`outputs`). Add settings
  only for a real per-machine need.
- Catppuccin Mocha colours live in `common/Style.qml`. Corners are always sharp:
  no `radius`. Size popup content for the bar; `BarPopup` scales it 1.5x when a
  key binding opens it centred.
- Pure logic goes in TypeScript `bar/BarLogic.mts` and is tested from Node; QML
  imports the committed, compiled `BarLogic.mjs` (`make build`). The QML engine
  has only the ES2017 library and no object spread; `tsconfig.build.json`
  enforces this. QML is tested offscreen through fixtures in `test/quickshell/`.
- The live bar reloads QML but keeps the `.mjs` it first loaded. After logic
  changes, kill the `quickshell` process and start it through the compositor
  (`niri msg action spawn -- qs --no-duplicate -c bilskirnir`) so it outlives
  your session.
- Bar behaviour and live-check gaps: `docs/bar.md`. Vocabulary: `docs/GLOSSARY.md`.

## Checks

Inside the devShell (`nix develop` or direnv):

```sh
make check
make test
```
