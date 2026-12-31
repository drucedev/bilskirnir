import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as launchCommand from "#logic/features/launcher/LaunchCommand";

test("launcher filters apps, launches through niri, and counts launches", () =>
    componentTest(import.meta.dirname, "launcher.qml", {
        NIRI_SOCKET: "/nonexistent",
        LAUNCHED: 'niri msg action spawn -- sh -c "$@"; exit $? sh brave',
    }));
test("launcher launches through Hyprland in a Hyprland session", () =>
    componentTest(import.meta.dirname, "launcher.qml", {
        HYPRLAND_INSTANCE_SIGNATURE: "test",
        LAUNCHED: "hyprctl dispatch hl.dsp.exec_cmd(\"exec 'brave'\")",
    }));
test("apps launch through Niri under a shell that waits for them", () => {
    const spawn = ["niri", "msg", "action", "spawn", "--"];
    const wait = '"$@"; exit $?';
    assert.deepEqual(
        launchCommand.launchCommand(["steam"], "", false),
        spawn.concat(["sh", "-c", wait, "sh", "steam"]),
    );
    assert.deepEqual(
        launchCommand.launchCommand(["btop"], "", true),
        spawn.concat(["sh", "-c", wait, "sh", "ghostty", "-e", "btop"]),
    );
    assert.deepEqual(
        launchCommand.launchCommand(["make", "run"], "/tmp/my dir", false),
        spawn.concat(["sh", "-c", 'cd "$1" && shift && "$@"; exit $?', "sh", "/tmp/my dir", "make", "run"]),
    );
});

// The shell script inside hyprctl's Lua dispatch expression.
function hyprlandScript(command: string[]): string {
    assert.deepEqual(command.slice(0, 2), ["hyprctl", "dispatch"]);
    const match = /^hl\.dsp\.exec_cmd\("((?:[^"\\\n]|\\(?:\d{3}|["\\n]))*)"\)$/.exec(command[2]);
    assert.ok(match, command[2]);
    return match[1].replace(/\\(\d{3}|.)/g, (_, code: string) =>
        code === "n" ? "\n" : /\d/.test(code) ? String.fromCharCode(Number(code)) : code,
    );
}

test("apps launch through Hyprland's shell with arguments and directory intact", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'it\'s $HOME; "dir" '));
    try {
        const args = ["", "a b", "it's", '"$HOME" `id` $(id)', "\\n \\", "two\nlines", "; exit 1 #", "*", "ü"];
        const report = "console.log(JSON.stringify([process.cwd(), process.argv.slice(1)]))";
        const command = launchCommand.launchCommand(
            [process.execPath, "-e", report, "--", ...args],
            dir,
            false,
            "hyprland",
        );
        const output = execFileSync("/bin/sh", ["-c", hyprlandScript(command)], { encoding: "utf8" });
        assert.deepEqual(JSON.parse(output), [fs.realpathSync(dir), args]);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    // hyprctl reroutes requests that contain words such as /hyprpaper.
    assert.doesNotMatch(launchCommand.launchCommand(["/bin/hyprpaper"], "", false, "hyprland")[2], /\//);
    assert.equal(
        hyprlandScript(launchCommand.launchCommand(["btop"], "", true, "hyprland")),
        "exec 'ghostty' '-e' 'btop'",
    );
});
