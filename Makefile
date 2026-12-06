.DEFAULT_GOAL := check
.PHONY: build watch check fmt-check fmt lint test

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
	node --test
