import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.join(import.meta.dirname, "../..");

// Runs a fixture beside the production modules in offscreen qs; it must log PASS.
export async function componentTest(directory: string, fixture: string, extraEnv: Record<string, string> = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-bar-test-"));
    try {
        for (const name of ["src", "generated"])
            fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
        fs.copyFileSync(path.join(directory, fixture), path.join(dir, "test.qml"));
        const env: NodeJS.ProcessEnv = { ...process.env, QT_QPA_PLATFORM: "offscreen", NO_COLOR: "1" };
        // The session running the tests must not decide which compositor they see.
        for (const name of ["WAYLAND_DISPLAY", "NIRI_SOCKET", "HYPRLAND_INSTANCE_SIGNATURE"]) delete env[name];
        Object.assign(env, extraEnv);
        const { code, output } = await new Promise<{ code: number | null; output: string }>((resolve, reject) => {
            const child = spawn("qs", ["-p", path.join(dir, "test.qml")], { env });
            let output = "";
            child.stdout.on("data", (data) => {
                output += data;
            });
            child.stderr.on("data", (data) => {
                output += data;
            });
            const timer = setTimeout(() => child.kill("SIGKILL"), 8000);
            child.on("error", reject);
            child.on("close", (code) => {
                clearTimeout(timer);
                resolve({ code, output });
            });
        });
        assert.equal(code, 0, output);
        assert.match(output, /PASS:/);
        assert.doesNotMatch(output, /ERROR|ReferenceError|TypeError|Binding loop|Unable to assign|usedbeforedeclared/);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
}
