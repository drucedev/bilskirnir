# Project notes

Bilskirnir: a Quickshell config whose checkout is the live config dir
(`~/.config/quickshell/bilskirnir`). Quickshell loads `shell.qml`, which starts
`src/shell/Shell.qml`. Group each feature's QML and TypeScript in
`src/features/<name>/`. The bar hosts buttons; the launcher and wallpaper
picker work without a bar. Shared code lives in `src/ui/`, `src/theme/` and
`src/compositor/`. Each QML module has a `qmldir`; tooling discovers them
under `src/`. Keep the root for entry points and tooling config only.

- One user setting: optional, gitignored `local.json` (`outputs`). Add settings
  only for a real per-machine need.
- Catppuccin Mocha colours live in `src/theme/Style.qml`. Corners are always sharp:
  no `radius`. Size popup content for the bar; `PopupCard` scales it 1.5x when a
  key binding opens it centred.
- Pure logic goes in TypeScript (`.mts`) and is tested from Node; QML
  imports committed `.mjs` files under `generated/` (`make build`). The QML engine
  has only the ES2017 library and no object spread; `tsconfig.build.json`
  enforces this. QML is tested offscreen with fixtures under `test/` mirroring `src/`.
  Use Unicode escapes for Font Awesome icons; editors can drop literal glyphs.
- The live bar reloads QML but keeps the `.mjs` it first loaded. After logic
  changes, kill the `quickshell` process and start it through the compositor
  (`niri msg action spawn -- qs --no-duplicate -c bilskirnir`) so it outlives
  your session.
- Feature guide: `docs/architecture.md`. Live checks: `docs/development.md`. Vocabulary: `docs/GLOSSARY.md`.

## Checks

Inside the devShell (`nix develop` or direnv):

```sh
make check
make test
```
