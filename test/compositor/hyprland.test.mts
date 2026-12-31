import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { componentTest } from "../support/quickshell.mts";
import * as hyprland from "#logic/compositor/Hyprland";
import * as labels from "#logic/features/bar/Labels";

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
        await componentTest(import.meta.dirname, "hyprland.qml", {
            XDG_RUNTIME_DIR: dir,
            HYPRLAND_INSTANCE_SIGNATURE: "test",
        });
        assert.equal(subscriptions, 2);
        assert.deepEqual(dispatches, ['dispatch hl.dsp.focus({ workspace = "4" })']);
    } finally {
        for (const socket of connections) socket.destroy();
        await new Promise((resolve) => events.close(resolve));
        await new Promise((resolve) => requests.close(resolve));
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("Hyprland workspaces sort by number, then name, and are labelled by name", () => {
    const ws = (address: string, name: string, monitor: string) => ({ address, name, monitor, type: "normal" });
    const { workspaces } = hyprland.hyprlandState([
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
        workspaces.map((item) => [item.id, item.idx, item.output, item.is_focused, labels.workspaceLabel(item)]),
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
    assert.equal(hyprland.hyprlandRequest([]), `[[BATCH]]${last}`);
    // Lua escapes the quote; the batch escapes that backslash and the semicolon.
    assert.equal(
        hyprland.hyprlandRequest([hyprland.hyprlandFocus('a";b')]),
        `[[BATCH]]dispatch hl.dsp.focus({ workspace = "name:a\\\\"\\;b" });${last}`,
    );
});
