import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
// The compiled module QML imports; types come from BarLogic.mts.
import * as logic from "../bar/BarLogic.mjs";

const ROOT = path.join(import.meta.dirname, "..");
// QML modules the shell imports; fixtures load them the same way.
const MODULES = ["bar", "common"];

// Runs a fixture beside the production modules in offscreen qs; it must log PASS.
async function componentTest(fixture: string, extraEnv: Record<string, string> = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-bar-test-"));
    try {
        for (const name of MODULES) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
        fs.copyFileSync(path.join(import.meta.dirname, "quickshell", fixture), path.join(dir, "test.qml"));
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

const workspace = (id: number, output: string, idx: number, extra: Partial<logic.Workspace> = {}): logic.Workspace => ({
    id,
    output,
    idx,
    name: null,
    is_active: false,
    is_focused: false,
    is_urgent: false,
    active_window_id: null,
    ...extra,
});

const niriWindow = (id: number, extra: Partial<logic.NiriWindow> = {}): logic.NiriWindow => ({
    id,
    title: null,
    app_id: null,
    is_focused: false,
    ...extra,
});

const limit = (percent: number, resetsAt: number): logic.AgentLimit => ({ label: "Weekly", percent, resetsAt });

const ids = (list: { id: number }[]) => list.map((item) => item.id);

test("clock, audio, and tray components handle click and scroll signals under a German locale", () =>
    componentTest("components.qml", {
        LC_ALL: "de_DE.UTF-8",
        LANG: "de_DE.UTF-8",
        LANGUAGE: "de_DE",
    }));

test("popup cards open on their output, take focus, and stay on screen", () => componentTest("popups.qml"));

test("audio menu sets volume, mutes, and picks devices", () => componentTest("audio.qml"));
test("launcher filters apps, launches through niri, and counts launches", () =>
    componentTest("launcher.qml", {
        NIRI_SOCKET: "/nonexistent",
        LAUNCHED: 'niri msg action spawn -- sh -c "$@"; exit $? sh brave',
    }));
test("launcher launches through Hyprland in a Hyprland session", () =>
    componentTest("launcher.qml", {
        HYPRLAND_INSTANCE_SIGNATURE: "test",
        LAUNCHED: "hyprctl dispatch hl.dsp.exec_cmd(\"exec 'brave'\")",
    }));
test("wallpaper menu lists images, marks the current one, and applies with awww", () => componentTest("wallpaper.qml"));
test("network menu switches Wi-Fi, joins, asks for passwords, and forgets", () => componentTest("network.qml"));
test("power menu runs lock and log out at once and confirms restart and power off", () =>
    componentTest("power.qml", {
        NIRI_SOCKET: "/nonexistent",
        LOGOUT: "niri msg action quit --skip-confirmation",
    }));
test("power menu logs out of Hyprland in a Hyprland session", () =>
    componentTest("power.qml", {
        HYPRLAND_INSTANCE_SIGNATURE: "test",
        LOGOUT: "hyprctl dispatch hl.dsp.exit()",
    }));

test("agents popup follows sign-ins and asks for limits sparingly", async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-agents-test-"));
    fs.mkdirSync(path.join(home, ".claude"));
    fs.mkdirSync(path.join(home, ".pi/agent"), { recursive: true });
    try {
        await componentTest("agents.qml", { TEST_HOME: home });
    } finally {
        fs.rmSync(home, { recursive: true, force: true });
    }
});

test("Niri adapter subscribes, focuses on a separate socket, and reconnects", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-niri-test-"));
    const socketPath = path.join(dir, "niri.sock");
    const connections = new Set<net.Socket>();
    let subscriptions = 0;
    const actions: unknown[] = [];
    const protocolErrors: string[] = [];
    const server = net.createServer((socket) => {
        connections.add(socket);
        socket.on("close", () => connections.delete(socket));
        let buffer = "";
        let subscribed = false;
        socket.on("data", (data) => {
            buffer += data;
            while (buffer.includes("\n")) {
                const end = buffer.indexOf("\n");
                const request = JSON.parse(buffer.slice(0, end));
                buffer = buffer.slice(end + 1);
                if (subscribed) {
                    protocolErrors.push("request written after EventStream");
                    socket.destroy();
                    continue;
                }
                if (request === "EventStream") {
                    subscribed = true;
                    subscriptions++;
                    socket.write('{"Ok":"Handled"}\n');
                    const windows =
                        subscriptions === 1
                            ? [niriWindow(4, { app_id: "bar-test-app", is_focused: true })]
                            : [niriWindow(8, { app_id: "other-app", is_focused: true })];
                    socket.write(`${JSON.stringify({ WindowsChanged: { windows } })}\n`);
                    // Split one event across writes to exercise frame buffering.
                    const snapshot = `${JSON.stringify({
                        WorkspacesChanged: {
                            workspaces:
                                subscriptions === 1
                                    ? [workspace(1, "DP-5", 3, { name: "terminal" }), workspace(7, "HDMI-A-5", 12)]
                                    : [workspace(9, "DP-5", 1)],
                        },
                    })}\n`;
                    socket.write(snapshot.slice(0, 19));
                    setTimeout(() => {
                        if (!socket.destroyed) socket.write(snapshot.slice(19));
                    }, 10);
                } else {
                    actions.push(request);
                    socket.write('{"Ok":"Handled"}\n');
                    // A lost event stream must clear stale state and resubscribe.
                    for (const client of connections) client.end();
                }
            }
        });
    });
    try {
        await new Promise<void>((resolve) => server.listen(socketPath, resolve));
        await componentTest("niri.qml", { NIRI_SOCKET: socketPath });
        assert.deepEqual(protocolErrors, []);
        assert.equal(subscriptions, 2);
        assert.deepEqual(actions, [{ Action: { FocusWorkspace: { reference: { Id: 7 } } } }]);
    } finally {
        for (const socket of connections) socket.destroy();
        await new Promise((resolve) => server.close(resolve));
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("Hyprland adapter snapshots on events, focuses by address, and reconnects", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-hypr-test-"));
    const sockets = path.join(dir, "hypr", "test");
    fs.mkdirSync(sockets, { recursive: true });
    const ws = (address: string, monitor: string, type = "normal") => ({ address, name: address, monitor, type });
    const start = [
        ws("4", "HDMI-A-5"),
        ws("special:magic", "DP-5", "special"),
        ws("mail", "HDMI-A-5"),
        ws("3", "DP-5"),
        ws("1", "DP-5"),
        ws("5", "HDMI-A-5"),
        ws("2", "DP-5"),
    ];
    let state: { workspaces: object[]; focused: string; window: object } = { workspaces: [], focused: "", window: {} };
    const subscribers = new Set<net.Socket>();
    const connections = new Set<net.Socket>();
    const dispatches: string[] = [];
    let snapshots = 0;
    let recovering = false;
    let subscriptions = 0;
    const emit = (event: string) => {
        for (const socket of subscribers) socket.write(event);
    };
    const events = net.createServer((socket) => {
        connections.add(socket);
        subscribers.add(socket);
        socket.on("close", () => subscribers.delete(socket));
        subscriptions++;
        if (subscriptions === 2)
            state = { workspaces: [ws("2", "DP-5")], focused: "2", window: { class: "other-app", title: "é" } };
    });
    const requests = net.createServer((socket) => {
        connections.add(socket);
        socket.once("data", (data) => {
            const commands = String(data)
                .replace(/^\[\[BATCH\]\]/, "")
                .split(";");
            const replies = commands.map((command) => {
                if (command.startsWith("dispatch ")) {
                    dispatches.push(command);
                    state = { workspaces: start, focused: "4", window: {} };
                    return "ok";
                }
                if (command === "j/workspaces") return JSON.stringify(state.workspaces);
                if (command === "j/activeworkspace") return JSON.stringify({ address: state.focused });
                if (command === "j/activewindow") return JSON.stringify(state.window);
                return "unknown request";
            });
            snapshots++;
            // Hyprland answers with plain text while no monitor is focused; no event follows.
            if (subscriptions === 2 && !recovering) {
                recovering = true;
                replies[1] = "unsafe state";
            }
            // Split mid-character, as a large reply can be.
            const reply = Buffer.from(replies.join("\n\n\n"));
            const cut = Math.max(reply.indexOf("é"), 0) + 1;
            socket.write(reply.subarray(0, cut));
            // A change while a snapshot is under way needs another snapshot.
            if (snapshots === 1) {
                state = { workspaces: start, focused: "1", window: { class: "bar-test-app", title: "é" } };
                emit("workspacev2>>1,terminal\n");
            }
            // An event with no snapshot under way, split across writes.
            if (snapshots === 2)
                setTimeout(() => {
                    state = { workspaces: start, focused: "1", window: { class: "next-app", title: "é" } };
                    emit("activewin");
                    setTimeout(() => emit("dowv2>>5f\n"), 5);
                }, 60);
            setTimeout(() => {
                socket.end(reply.subarray(cut));
                // A lost event stream must clear stale state and resubscribe.
                if (dispatches.length === 1 && subscriptions === 1)
                    setTimeout(() => {
                        for (const client of subscribers) client.end();
                    }, 100);
            }, 20);
        });
    });
    try {
        await new Promise<void>((resolve) => events.listen(path.join(sockets, ".socket2.sock"), resolve));
        await new Promise<void>((resolve) => requests.listen(path.join(sockets, ".socket.sock"), resolve));
        await componentTest("hyprland.qml", { XDG_RUNTIME_DIR: dir, HYPRLAND_INSTANCE_SIGNATURE: "test" });
        assert.equal(subscriptions, 2);
        assert.deepEqual(dispatches, ['dispatch hl.dsp.focus({ workspace = "4" })']);
    } finally {
        for (const socket of connections) socket.destroy();
        await new Promise((resolve) => events.close(resolve));
        await new Promise((resolve) => requests.close(resolve));
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("the session's environment picks the compositor", () => {
    assert.equal(logic.compositor("/run/niri.sock", null), "niri");
    assert.equal(logic.compositor(null, "abc_1"), "hyprland");
    assert.equal(logic.compositor("", "abc_1"), "hyprland");
    assert.equal(logic.compositor("/run/niri.sock", "abc_1"), "niri");
    // Neither: the Niri adapter warns that workspace controls are unavailable.
    assert.equal(logic.compositor(null, null), "niri");
});

test("Hyprland workspaces sort by number, then name, and are labelled by name", () => {
    const ws = (address: string, name: string, monitor: string) => ({ address, name, monitor, type: "normal" });
    const { workspaces } = logic.hyprlandState([
        JSON.stringify([
            ws("web", "web", "DP-5"),
            ws("10", "10", "DP-5"),
            ws("4", "discord", "HDMI-A-5"),
            ws("1", "x", "?"),
        ]),
        '{"address": "4"}',
        "{}",
    ]);
    assert.deepEqual(
        workspaces.map((item) => [item.id, item.idx, item.output, item.is_focused, logic.workspaceLabel(item)]),
        [
            ["1", "1", null, false, "Workspace x"],
            ["4", "4", "HDMI-A-5", true, "Discord"],
            ["10", "10", "DP-5", false, "Workspace 10"],
            ["web", "web", "DP-5", false, "Workspace web"],
        ],
    );
});

test("Hyprland focus requests address named workspaces and survive batching", () => {
    const last = "j/workspaces;j/activeworkspace;j/activewindow;";
    assert.equal(logic.hyprlandRequest([]), `[[BATCH]]${last}`);
    // Lua escapes the quote; the batch escapes that backslash and the semicolon.
    assert.equal(
        logic.hyprlandRequest([logic.hyprlandFocus('a";b')]),
        `[[BATCH]]dispatch hl.dsp.focus({ workspace = "name:a\\\\"\\;b" });${last}`,
    );
});

test("workspace snapshots replace state and sort across outputs", () => {
    const state = logic.workspaceEvent([], {
        WorkspacesChanged: {
            workspaces: [workspace(7, "HDMI-A-5", 1), workspace(2, "DP-5", 2), workspace(1, "DP-5", 1)],
        },
    });
    assert.deepEqual(ids(state), [1, 2, 7]);
    const replaced = logic.workspaceEvent(state, { WorkspacesChanged: { workspaces: [workspace(7, "HDMI-A-5", 1)] } });
    assert.deepEqual(ids(replaced), [7]);
});

test("workspace activation is per output and focus is global", () => {
    const state = [
        workspace(1, "DP-5", 1, { is_active: true }),
        workspace(2, "DP-5", 2),
        workspace(7, "HDMI-A-5", 1, { is_active: true, is_focused: true }),
    ];
    const next = logic.workspaceEvent(state, { WorkspaceActivated: { id: 2, focused: true } });
    assert.deepEqual(
        next.map((ws) => [ws.is_active, ws.is_focused]),
        [
            [false, false],
            [true, true],
            [true, false],
        ],
    );
    assert.equal(state[2]?.is_focused, true, "previous state is not mutated");
});

test("window focus follows open and focus events", () => {
    const replaced = logic.windowEvent([], {
        WindowsChanged: { windows: [niriWindow(1, { is_focused: true }), niriWindow(2)] },
    });
    assert.equal(logic.focusedWindow(replaced)?.id, 1);
    const opened = logic.windowEvent(replaced, {
        WindowOpenedOrChanged: { window: niriWindow(3, { is_focused: true }) },
    });
    const focused = (state: logic.NiriWindow[]) => ids(state.filter((window) => window.is_focused));
    assert.deepEqual(ids(opened), [1, 2, 3]);
    assert.deepEqual(focused(opened), [3]);
    assert.equal(replaced[0]?.is_focused, true, "previous state is not mutated");
    const moved = logic.windowEvent(opened, { WindowFocusChanged: { id: 2 } });
    assert.deepEqual(focused(moved), [2]);
    assert.equal(logic.focusedWindow(logic.windowEvent(moved, { WindowFocusChanged: { id: null } })), null);
});

test("closing the focused window leaves nothing focused", () => {
    const state = [niriWindow(1), niriWindow(2, { is_focused: true })];
    const closed = logic.windowEvent(state, { WindowClosed: { id: 2 } });
    assert.deepEqual(ids(closed), [1]);
    assert.equal(logic.focusedWindow(closed), null);
});

test("local config selects bar outputs; no config means every output", () => {
    assert.equal(logic.configuredOutputs(""), null);
    assert.equal(logic.configuredOutputs("{}"), null);
    assert.deepEqual(logic.configuredOutputs('{"outputs": ["DP-5", "HDMI-A-5"]}'), ["DP-5", "HDMI-A-5"]);
    assert.throws(() => logic.configuredOutputs('{"outputs": "DP-5"}'), /outputs/);
    assert.throws(() => logic.configuredOutputs('{"outputs": [5]}'), /outputs/);
    assert.throws(() => logic.configuredOutputs("{"));
    for (const notObject of ["[]", "42", '"DP-5"', "null"])
        assert.throws(() => logic.configuredOutputs(notObject), /object/);
    assert.equal(logic.showsBar("HDMI-A-5", null), true);
    assert.equal(logic.showsBar("HDMI-A-5", ["DP-5"]), false);
    assert.equal(logic.showsBar("DP-5", ["DP-5"]), true);
});

test("ISO week handles year boundaries", () => {
    for (const [year, month, day, week] of [
        [2021, 0, 1, 53],
        [2021, 0, 4, 1],
        [2024, 11, 30, 1],
    ]) {
        assert.equal(logic.isoWeek(new Date(year, month, day, 12)), week);
    }
});

test("network icon distinguishes Wi-Fi off from disconnected", () => {
    assert.equal(logic.networkIcon("off", 0), "󰤭");
    assert.equal(logic.networkIcon("disconnected", 0), "󰤮");
    assert.equal(logic.networkIcon("wired", 0), "󰈀");
});

test("Wi-Fi rows lead with the connected and saved networks", () => {
    const net = (name: string, signalStrength: number, extra: Partial<logic.WifiNetworkLike> = {}) => ({
        name,
        signalStrength,
        connected: false,
        known: false,
        stateChanging: false,
        security: 3,
        ...extra,
    });
    const open = [10];
    const enterprise = [2];
    const rows = logic.wifiRows(
        [
            net("strong", 0.9),
            null,
            net("", 1),
            net("cafe", 0.5, { security: 10 }),
            net("saved", 0.2, { known: true }),
            net("home", 0.6, { connected: true }),
            net("office", 0.5, { security: 2 }),
        ],
        open,
        enterprise,
    );
    assert.deepEqual(
        rows.map((row) => row.name),
        ["home", "saved", "strong", "cafe", "office"],
    );
    assert.deepEqual(
        rows.map((row) => logic.wifiAction(row)),
        ["disconnect", "connect", "password", "connect", "unsupported"],
    );
    assert.equal(rows[3].secure, false);
    assert.equal(rows[4].enterprise, true);
    const objects = [net("a", 1), net("b", 1)];
    assert.equal(logic.wifiNetwork("b", objects), objects[1]);
    assert.equal(logic.wifiNetwork("", objects), null);
    assert.equal(logic.wifiNetwork("gone", objects), null);
});

test("fuzzy scores favour prefixes, word starts, and runs", () => {
    assert.equal(logic.fuzzyScore("xyz", "Steam"), 0);
    assert.equal(logic.fuzzyScore("", "Steam"), 1);
    assert.ok(logic.fuzzyScore("st", "Steam") > logic.fuzzyScore("st", "System Monitor"));
    assert.ok(logic.fuzzyScore("mon", "System Monitor") > logic.fuzzyScore("mon", "Lemonade"));
    assert.ok(logic.fuzzyScore("vs", "VintageStory") > logic.fuzzyScore("vs", "Envious"));
    assert.ok(logic.fuzzyScore("ztx", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzt x") >= 1);
});

test("launcher results rank by match, then launches, then name", () => {
    const app = (id: string, name: string, extra: Partial<logic.AppEntry> = {}): logic.AppEntry => ({
        id,
        name,
        genericName: "",
        icon: id,
        keywords: [],
        noDisplay: false,
        ...extra,
    });
    const entries = [
        app("btop", "btop++", { genericName: "System Monitor" }),
        app("brave-browser", "Brave Web Browser", { genericName: "Web Browser" }),
        null,
        app("hidden", "Hidden", { noDisplay: true }),
        app("org.gnome.Nautilus", "Files", { keywords: ["folder", "explore"] }),
        app("x", "X", { keywords: ["twitter"] }),
    ];
    const counts = logic.parseLaunchCounts("brave-browser.desktop|29\nbtop.desktop|9\nbad line\nx|3\n");
    assert.deepEqual(counts, { "brave-browser": 29, btop: 9, x: 3 });
    const ids = (query: string) => logic.launcherResults(entries, query, counts).map((row) => row.id);
    assert.deepEqual(ids(""), ["brave-browser", "btop", "x", "org.gnome.Nautilus"]);
    assert.deepEqual(ids("b"), ["brave-browser", "btop"]);
    assert.deepEqual(ids("  web   brow "), ["brave-browser"]);
    assert.deepEqual(ids("monitor"), ["btop"]);
    assert.deepEqual(ids("twit"), ["x"]);
    assert.deepEqual(ids("nautilus"), ["org.gnome.Nautilus"]);
    assert.deepEqual(ids("hidden"), []);
    assert.deepEqual(logic.launcherResults(entries, "files", {})[0], {
        id: "org.gnome.Nautilus",
        name: "Files",
        genericName: "",
        icon: "org.gnome.Nautilus",
    });
});

test("calculations follow precedence and accept typed operator variants", () => {
    const cases = {
        "2+3*4": "14",
        " ( 2 + 3 ) * 4 ": "20",
        "10-2-3": "5",
        "12/3/2": "2",
        "2^3^2": "512",
        "-2^2": "-4",
        "2^-1": "0.5",
        "3*-2": "-6",
        "3x4": "12",
        "3×4÷2": "6",
        "1,5+.5": "2",
        "10/4": "2.5",
    };
    for (const [text, result] of Object.entries(cases)) assert.equal(logic.calculate(text), result, text);
});

test("calculations hide float noise but keep whole numbers exact", () => {
    assert.equal(logic.calculate("0.1+0.2"), "0.3");
    assert.equal(logic.calculate("0.3-0.2-0.1"), "0");
    assert.equal(logic.calculate("1.1*1.1-1.21"), "0");
    assert.equal(logic.calculate("1.1^2-1.21"), "0");
    assert.equal(logic.calculate("0.7/0.1-7"), "0");
    assert.equal(logic.calculate("10^15+0.5-10^15"), "0.5");
    assert.equal(logic.calculate("10^15/2+0.125-10^15/2"), "0.125");
    assert.equal(logic.calculate("1234567*1234567"), "1524155677489");
    assert.equal(logic.calculate("10^21"), "1e+21");
});

test("text that is not a complete calculation has no result", () => {
    for (const text of ["", "7", "-7", "(7)", "12*", "(1+2", "1+2)", "1 2+3", "1.2.3+1", "x", "x11", "7zip", "2+a"])
        assert.equal(logic.calculate(text), "", text);
    assert.equal(logic.calculate(`${"(".repeat(50000)}1+1${")".repeat(50000)}`), "");
    for (const text of ["1/0", "0/0", "10^999", "2+a^0", "1/(1/0)", "1/(0.3-0.2-0.1)"])
        assert.equal(logic.calculate(text), "", text);
});

test("launch counts round-trip as id|count lines", () => {
    const counts = logic.countLaunch(logic.countLaunch({ zed: 1 }, "steam"), "zed");
    assert.deepEqual(counts, { zed: 2, steam: 1 });
    assert.equal(logic.formatLaunchCounts(counts), "steam|1\nzed|2\n");
    assert.deepEqual(logic.parseLaunchCounts(logic.formatLaunchCounts(counts)), counts);
});

test("apps launch through Niri under a shell that waits for them", () => {
    const spawn = ["niri", "msg", "action", "spawn", "--"];
    const wait = '"$@"; exit $?';
    assert.deepEqual(logic.launchCommand(["steam"], "", false), spawn.concat(["sh", "-c", wait, "sh", "steam"]));
    assert.deepEqual(
        logic.launchCommand(["btop"], "", true),
        spawn.concat(["sh", "-c", wait, "sh", "ghostty", "-e", "btop"]),
    );
    assert.deepEqual(
        logic.launchCommand(["make", "run"], "/tmp/my dir", false),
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
        const command = logic.launchCommand([process.execPath, "-e", report, "--", ...args], dir, false, "hyprland");
        const output = execFileSync("/bin/sh", ["-c", hyprlandScript(command)], { encoding: "utf8" });
        assert.deepEqual(JSON.parse(output), [fs.realpathSync(dir), args]);
    } finally {
        fs.rmSync(dir, { recursive: true, force: true });
    }
    // hyprctl reroutes requests that contain words such as /hyprpaper.
    assert.doesNotMatch(logic.launchCommand(["/bin/hyprpaper"], "", false, "hyprland")[2], /\//);
    assert.equal(hyprlandScript(logic.launchCommand(["btop"], "", true, "hyprland")), "exec 'ghostty' '-e' 'btop'");
});

test("wallpapers list images and the ones awww shows", () => {
    assert.deepEqual(logic.wallpaperFiles("nix2.png\nnotes.txt\n\nart/b c.JPG\nanime.webp\n"), [
        "anime.webp",
        "art/b c.JPG",
        "nix2.png",
    ]);
    const query = [
        ": HDMI-A-5: 1440x2560, scale: 1.5, currently displaying: image: /w/a b.png",
        ": DP-5: 2560x1440, scale: 1, currently displaying: image: /w/a b.png",
        ": DP-6: 1920x1080, scale: 1, currently displaying: color: 000000",
    ].join("\n");
    assert.deepEqual(logic.awwwImages(query), ["/w/a b.png"]);
    assert.equal(logic.fileUrl("/w/a b#1?.png"), "file:///w/a%20b%231%3F.png");
});

test("grid steps wrap sideways and stop at the top and bottom", () => {
    assert.equal(logic.gridStep(3, 1, 0, 4, 3), 0);
    assert.equal(logic.gridStep(0, -1, 0, 4, 3), 3);
    assert.equal(logic.gridStep(1, 0, 1, 4, 3), 1);
    assert.equal(logic.gridStep(0, 0, 1, 4, 3), 3);
    assert.equal(logic.gridStep(3, 0, -1, 4, 3), 0);
    assert.equal(logic.gridStep(0, 0, -1, 4, 3), 0);
    assert.equal(logic.gridStep(0, 1, 0, 0, 3), 0);
});

test("network tooltip reports Wi-Fi radio state", () => {
    const radio = (enabled: boolean, hardware = true): logic.Radio => ({ enabled, hardware });
    assert.equal(logic.networkTooltip("wlan0", "10.0.0.2", "wifi", radio(true)), "wlan0: 10.0.0.2");
    assert.equal(logic.networkTooltip("enp1", "", "wired", radio(true)), "enp1: Reading IP address…\nWi-Fi: on");
    assert.equal(logic.networkTooltip("enp1", "10.0.0.3", "wired", radio(false)), "enp1: 10.0.0.3\nWi-Fi: off");
    assert.equal(
        logic.networkTooltip("enp1", "10.0.0.3", "wired", radio(true, false)),
        "enp1: 10.0.0.3\nWi-Fi blocked by hardware switch",
    );
    assert.equal(logic.networkTooltip("", "", "off", radio(false)), "Wi-Fi off");
    assert.equal(logic.networkTooltip("", "", "off", radio(true, false)), "Wi-Fi blocked by hardware switch");
    assert.equal(logic.networkTooltip("", "", "disconnected", radio(true)), "Disconnected");
});

test("popups follow the focused output when it has a bar", () => {
    assert.equal(
        logic.focusedOutput([workspace(1, "DP-5", 1), workspace(2, "HDMI-A-5", 1, { is_focused: true })]),
        "HDMI-A-5",
    );
    assert.equal(logic.focusedOutput([]), "");
    assert.equal(logic.popupOutput("HDMI-A-5", ["DP-5", "HDMI-A-5"]), "HDMI-A-5");
    assert.equal(logic.popupOutput("HDMI-A-5", ["DP-5"]), "DP-5");
    assert.equal(logic.popupOutput("", ["DP-5"]), "DP-5");
    assert.equal(logic.popupOutput("DP-5", []), "");
});

test("popups centre under their button and stay on screen", () => {
    assert.equal(logic.popupX(500, 200, 1000, 8), 400);
    assert.equal(logic.popupX(990, 200, 1000, 8), 792);
    assert.equal(logic.popupX(10, 200, 1000, 8), 8);
});

test("volume steps clamp, avoid float drift, and wheel notches carry over", () => {
    assert.equal(logic.stepVolume(0.5, 1), 0.55);
    assert.equal(logic.stepVolume(0.55, -2), 0.45);
    assert.equal(logic.stepVolume(0.99, 1), 1);
    assert.equal(logic.stepVolume(0.01, -1), 0);
    assert.deepEqual(logic.wheelSteps(0, 60), { steps: 0, remainder: 60 });
    assert.deepEqual(logic.wheelSteps(60, 60), { steps: 1, remainder: 0 });
    assert.deepEqual(logic.wheelSteps(0, -250), { steps: -2, remainder: -10 });
    assert.equal(logic.micIcon(true), "\uf131");
    assert.equal(logic.micIcon(false), "\uf130");
    assert.deepEqual(
        [logic.audioIcon(0.2, false, false), logic.audioIcon(0.5, false, false), logic.audioIcon(1, false, false)],
        ["\uf026", "\uf027", "\uf028"],
    );
    assert.equal(logic.audioIcon(0.5, true, true), "\uf026");
    assert.equal(logic.audioIcon(0.5, false, true), "\uf025");
});

test("audio rows list output then input devices without streams or silent nodes", () => {
    const node = (id: number, name: string, isSink: boolean, extra: Partial<logic.AudioNode> = {}) => ({
        id,
        name,
        description: `${name} description`,
        nickname: "",
        isSink,
        isStream: false,
        audio: {},
        ...extra,
    });
    const nodes = [
        node(56, "yeti-out", true, { nickname: "Yeti X" }),
        node(55, "hdmi", true, { nickname: "DELL U2720Q" }),
        node(57, "yeti-in", false, { nickname: "Yeti X" }),
        node(83, "player", true, { isStream: true }),
        node(31, "Dummy-Driver", false, { audio: null }),
        node(60, "plain", false),
    ];
    const rows = logic.audioRows(nodes);
    assert.deepEqual(
        rows.map((row) => [row.section, row.header, row.id, row.label]),
        [
            ["output", "Output", -1, "Output"],
            ["output", "", 55, "DELL U2720Q"],
            ["output", "", 56, "Yeti X"],
            ["input", "Input", -1, "Input"],
            ["input", "", 60, "plain description"],
            ["input", "", 57, "Yeti X"],
        ],
    );
    assert.equal(logic.audioRowNode(rows[2], nodes), nodes[0]);
    assert.equal(logic.audioRowNode({ ...rows[2], name: "reused-id" }, nodes), null);
    assert.equal(logic.audioRows([]).length, 2);
});

test("power actions confirm destructive commands and offer firmware setup on Alt", () => {
    const reboot = logic.powerAction(3, false);
    const firmware = logic.powerAction(3, true);
    assert.deepEqual(reboot?.command, ["systemctl", "reboot"]);
    assert.deepEqual(firmware?.command, ["systemctl", "reboot", "--firmware-setup"]);
    assert.equal(logic.powerAction(0, true)?.id, "lock");
    assert.equal(logic.powerAction(9, false), undefined);

    const lock = logic.powerAction(0, false);
    assert.ok(lock && reboot && firmware);
    assert.deepEqual(logic.powerStep("", lock), { run: true, armed: "" });
    assert.deepEqual(logic.powerStep("", reboot), { run: false, armed: "reboot" });
    assert.deepEqual(logic.powerStep("reboot", reboot), { run: true, armed: "" });
    assert.deepEqual(logic.powerStep("reboot", firmware), { run: false, armed: "firmware" });
    assert.equal(logic.powerLabel(reboot, "reboot"), "Restart? Press again");
    assert.equal(logic.powerLabel(reboot, ""), "Restart");

    assert.deepEqual(
        ["l", "S", "o", "r", "p", "x", ""].map((key) => logic.powerKeyIndex(key)),
        [0, 1, 2, 3, 4, -1, -1],
    );
    assert.equal(new Set(logic.powerActions.map((action) => action.key)).size, logic.powerActions.length);
});

test("agent sign-ins come from subscriptions, not API keys", () => {
    const claude = { accessToken: "t", accountUuid: "a", subscriptionType: "pro", expiresAt: 5 };
    assert.deepEqual(logic.agentLogin("claude", JSON.stringify({ claudeAiOauth: claude })), {
        token: "t",
        account: "a",
        plan: "Pro",
        expiresAt: 5,
    });
    assert.equal(logic.agentLogin("codex", '{"OPENAI_API_KEY": "k", "tokens": null}'), null);
    assert.equal(logic.agentLogin("claude", "{"), null);
    assert.equal(logic.piClaudeLogin('{"anthropic": {"type": "api_key", "key": "k"}}'), null);
});

test("agent limits read each service's answer", () => {
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const answer = (id: logic.AgentId, body: unknown) =>
        logic.agentAnswer(logic.agentSignIn(logic.agentUsage(id), login), 200, JSON.stringify(body));
    const reset = "2026-12-28T20:00:00+00:00";
    const claude = answer("claude", {
        five_hour: { utilization: 0, resets_at: null },
        seven_day: { utilization: 7.4, resets_at: reset },
        limits: [
            { kind: "weekly_all", percent: 7, resets_at: reset, scope: null },
            { kind: "weekly_scoped", percent: 91, resets_at: reset, scope: { model: { display_name: "Opus" } } },
        ],
    });
    assert.deepEqual(claude.limits, [
        { label: "Session", percent: 0, resetsAt: 0 },
        { label: "Weekly", percent: 7, resetsAt: Date.parse(reset) },
        { label: "Opus", percent: 91, resetsAt: Date.parse(reset) },
    ]);
    const codex = answer("codex", {
        plan_type: "plus",
        rate_limit: {
            primary_window: { used_percent: 6, limit_window_seconds: 18000, reset_at: 1000 },
            secondary_window: { used_percent: 1, limit_window_seconds: 604800, reset_at: 2000 },
        },
    });
    assert.equal(codex.plan, "Plus");
    assert.deepEqual(codex.limits, [
        { label: "Session", percent: 6, resetsAt: 1000000 },
        { label: "Weekly", percent: 1, resetsAt: 2000000 },
    ]);
});

test("a failed check keeps an account's limits; another account's are dropped", () => {
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const known = { ...logic.agentSignIn(logic.agentUsage("claude"), login), limits: [limit(50, 0)] };
    for (const [status, body] of [
        [0, ""],
        [401, ""],
        [429, ""],
        [500, ""],
        [200, "<html>"],
    ] as const) {
        const failed = logic.agentAnswer(known, status, body);
        assert.deepEqual(failed.limits, known.limits);
        assert.notEqual(failed.problem, "");
    }
    assert.deepEqual(logic.agentSignIn(known, { ...login, token: "renewed" }).limits, known.limits);
    assert.deepEqual(logic.agentSignIn(known, { ...login, account: "b" }).limits, []);
});

test("agent rows show time left, drop reset windows, and warn near a limit", () => {
    const minute = 60000;
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const rows = (...limits: logic.AgentLimit[]) =>
        logic.agentRows([{ ...logic.agentUsage("claude"), login, limits }, logic.agentUsage("codex")], minute);
    const shown = rows(limit(10, minute), limit(20, 43 * minute), limit(30, 186 * minute), limit(89, 3061 * minute));
    assert.equal(shown.length, 1);
    assert.deepEqual(
        shown[0].limits.map(({ percent, left }) => [percent, left]),
        [
            [20, "42m"],
            [30, "3h 5m"],
            [89, "2d 3h"],
        ],
    );
    assert.equal(logic.agentsNearLimit(shown), false);
    assert.equal(logic.agentsNearLimit(rows(limit(90, 0))), true);
});
