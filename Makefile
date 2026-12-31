.DEFAULT_GOAL := check
.PHONY: build watch check fmt-check fmt lint test test-hyprland

# Compile QML logic modules (*.mts -> *.mjs). Quickshell runs the output.
build:
	tsc -p tsconfig.build.json

# Recompile on save while the live bar reloads the output.
watch:
	tsc -p tsconfig.build.json --watch --preserveWatchOutput

check:
	node scripts/quality.mts check

fmt-check:
	node scripts/quality.mts fmt-check

fmt:
	node scripts/quality.mts fmt

lint:
	node scripts/quality.mts lint

test: build
	node --test "test/**/*.test.mts"

# Run the shell in a real, sandboxed Hyprland; needs Nix and a Mesa GPU.
test-hyprland: build
	nix develop .#hyprland -c scripts/test-hyprland.sh
