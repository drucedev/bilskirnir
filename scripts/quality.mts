import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const fixtures = "test/";

type Mode = "check" | "fmt-check" | "fmt" | "lint";

function run(command: string, args: string[], cwd: string): void {
    const result = spawnSync(command, args, { cwd, stdio: "inherit" });
    if (result.error) throw result.error;
    if (result.signal) throw new Error(`${command} terminated by ${result.signal}`);
    if (result.status !== 0) process.exitCode = 1;
}

function capture(command: string, args: string[], cwd: string): Buffer {
    const result = spawnSync(command, args, { cwd, stdio: ["ignore", "pipe", "inherit"] });
    if (result.error) throw result.error;
    if (result.status !== 0) throw new Error(`${command} exited with status ${result.status ?? result.signal}`);
    return result.stdout;
}

function gitPaths(args: string[]): string[] {
    return [
        ...new Set(
            capture("git", [...args, "-z"], root)
                .toString()
                .split("\0")
                .filter(Boolean),
        ),
    ];
}

function scratch(callback: (dir: string) => void): void {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "bilskirnir-quality-"));
    try {
        callback(dir);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}

function fail(message: string): void {
    console.error(message);
    process.exitCode = 1;
}

const isQml = (file: string) => file.endsWith(".qml");
const isShell = (file: string) => file.endsWith(".sh") || file === ".githooks/pre-commit";
const isTs = (file: string) => file.endsWith(".mts");
// Biome formats and lints TypeScript and JSON; compiled *.mjs are excluded in biome.json.
const isBiome = (file: string) => isTs(file) || /\.jsonc?$/.test(file);

function biome(command: "format" | "lint", dir: string, files: string[], fix: boolean): void {
    if (files.length === 0) return;
    run("biome", [command, ...(fix ? ["--write"] : []), "--no-errors-on-unmatched", "--", ...files], dir);
}

function lintQml(dir: string, files: string[], imports: string[]): void {
    if (files.length === 0) return;
    // qmllint ignores a file's own qmldir unless it is passed explicitly, e.g. for singletons.
    const qmldirs = fs.globSync("src/**/qmldir", { cwd: dir }).flatMap((file) => ["-i", file]);
    run("qmllint", ["-W", "0", ...imports, ...qmldirs, ...files], dir);
}

// Type-check everything, then compile the QML logic modules aside and require
// the committed *.mjs to match: Quickshell runs those files, not the sources.
function typescript(dir: string, files: string[]): void {
    if (!files.some(isTs)) return;
    if (dir !== root && fs.existsSync(path.join(root, "node_modules")))
        fs.symlinkSync(fs.realpathSync(path.join(root, "node_modules")), path.join(dir, "node_modules"));
    run("tsc", ["-p", "tsconfig.json"], dir);
    scratch((out) => {
        run("tsc", ["-p", "tsconfig.build.json", "--outDir", out], dir);
        const sources = files.filter((file) => isTs(file) && file.startsWith("src/"));
        const compiled = sources.map((file) => file.replace(/^src\//, "generated/").replace(/\.mts$/, ".mjs"));
        for (const file of compiled) {
            const built = path.join(out, path.relative("generated", file));
            const committed = path.join(dir, file);
            if (!fs.existsSync(built)) continue; // tsc already reported why.
            if (!fs.existsSync(committed) || !fs.readFileSync(built).equals(fs.readFileSync(committed)))
                fail(`${file}: out of date; run make build`);
        }
        for (const file of files.filter((file) => file.endsWith(".mjs") && !compiled.includes(file)))
            fail(`${file}: no ${path.basename(file, ".mjs")}.mts source; delete it`);
    });
}

function lint(dir: string, files: string[]): void {
    const qml = files.filter(isQml);
    const shell = files.filter(isShell);
    if (qml.length) {
        const searchPath = process.env.BILSKIRNIR_QML_IMPORT_PATH;
        if (!searchPath) throw new Error("Set BILSKIRNIR_QML_IMPORT_PATH or enter the Nix dev shell.");
        const imports = searchPath
            .split(path.delimiter)
            .filter(Boolean)
            .flatMap((p) => ["-I", path.resolve(p)]);
        const tests = qml.filter((file) => file.startsWith(fixtures));
        lintQml(
            dir,
            qml.filter((file) => !file.startsWith(fixtures)),
            imports,
        );
        if (tests.length)
            scratch((copy) => {
                // Match the test runner: fixtures sit beside the production modules.
                const settings = path.join(dir, ".qmllint.ini");
                if (fs.existsSync(settings)) fs.copyFileSync(settings, path.join(copy, ".qmllint.ini"));
                for (const module of ["src", "generated"]) {
                    fs.cpSync(path.join(dir, module), path.join(copy, module), { recursive: true });
                }
                const copies = tests.map((file, index) => {
                    // Different features can use the same fixture name.
                    const name = `fixture${index}_${path.basename(file)}`;
                    fs.copyFileSync(path.join(dir, file), path.join(copy, name));
                    return name;
                });
                lintQml(copy, copies, imports);
            });
    }
    if (shell.length) run("shellcheck", ["--", ...shell], dir);
    biome("lint", dir, files.filter(isBiome), false);
    typescript(dir, files);
}

function format(dir: string, files: string[], fix: boolean): void {
    for (const file of files.filter(isQml)) {
        const args = ["--settings", ".qmlformat.ini", `./${file}`];
        if (fix) {
            run("qmlformat", ["--inplace", ...args], dir);
        } else if (!capture("qmlformat", args, dir).equals(fs.readFileSync(path.join(dir, file)))) {
            fail(`${file}: needs qmlformat`);
        }
    }
    const shell = files.filter(isShell);
    if (shell.length) run("shfmt", [fix ? "-w" : "-d", "--", ...shell], dir);
    biome("format", dir, files.filter(isBiome), fix);
}

function check(mode: Mode, dir: string, files: string[]): void {
    if (mode !== "lint") format(dir, files, mode === "fmt");
    if (mode === "lint" || mode === "check") lint(dir, files);
}

const relevant = (file: string) =>
    /\.(qml|sh|mts|mjs|jsonc?)$|(^|\/)qmldir$|^\.qml(format|lint)\.ini$/.test(file) || file === ".githooks/pre-commit";

try {
    const mode = process.argv[2];
    if (mode === "staged") {
        // Deletions and rename sources count: removing a component can break its consumers.
        const changed = gitPaths(["diff", "--cached", "--name-only", "--no-renames"]);
        if (changed.some(relevant)) {
            // Check staged content, unconverted, even when the working tree has other edits.
            scratch((dir) => {
                capture("git", ["-c", "core.autocrlf=false", "checkout-index", "--all", `--prefix=${dir}/`], root);
                const staged = gitPaths(["ls-files", "--cached"]);
                const formatAll = changed.includes(".qmlformat.ini") || changed.includes("biome.jsonc");
                format(
                    dir,
                    staged.filter((file) => formatAll || changed.includes(file)),
                    false,
                );
                // Lint and type checks are cross-file, so check every staged file.
                lint(dir, staged);
            });
        }
    } else if (mode === "check" || mode === "fmt-check" || mode === "fmt" || mode === "lint") {
        const files = gitPaths(["ls-files", "--cached", "--others", "--exclude-standard"]);
        check(
            mode,
            root,
            files.filter((file) => fs.existsSync(path.join(root, file))),
        );
    } else {
        throw new Error("Usage: node scripts/quality.mts {check|fmt-check|fmt|lint|staged}");
    }
} catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
}
