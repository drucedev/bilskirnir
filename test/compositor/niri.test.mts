import assert from "node:assert/strict";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { componentTest } from "../support/quickshell.mts";
import * as niri from "#logic/compositor/Niri";

const workspace = (id: number, output: string, idx: number, extra: Partial<niri.Workspace> = {}): niri.Workspace => ({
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

const niriWindow = (id: number, extra: Partial<niri.NiriWindow> = {}): niri.NiriWindow => ({
    id,
    title: null,
    app_id: null,
    is_focused: false,
    ...extra,
});

const ids = (list: { id: number }[]) => list.map((item) => item.id);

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
        await componentTest(import.meta.dirname, "niri.qml", { NIRI_SOCKET: socketPath });
        assert.deepEqual(protocolErrors, []);
        assert.equal(subscriptions, 2);
        assert.deepEqual(actions, [{ Action: { FocusWorkspace: { reference: { Id: 7 } } } }]);
    } finally {
        for (const socket of connections) socket.destroy();
        await new Promise((resolve) => server.close(resolve));
        fs.rmSync(dir, { recursive: true, force: true });
    }
});

test("workspace snapshots replace state and sort across outputs", () => {
    const state = niri.workspaceEvent([], {
        WorkspacesChanged: {
            workspaces: [workspace(7, "HDMI-A-5", 1), workspace(2, "DP-5", 2), workspace(1, "DP-5", 1)],
        },
    });
    assert.deepEqual(ids(state), [1, 2, 7]);
    const replaced = niri.workspaceEvent(state, { WorkspacesChanged: { workspaces: [workspace(7, "HDMI-A-5", 1)] } });
    assert.deepEqual(ids(replaced), [7]);
});

test("workspace activation is per output and focus is global", () => {
    const state = [
        workspace(1, "DP-5", 1, { is_active: true }),
        workspace(2, "DP-5", 2),
        workspace(7, "HDMI-A-5", 1, { is_active: true, is_focused: true }),
    ];
    const next = niri.workspaceEvent(state, { WorkspaceActivated: { id: 2, focused: true } });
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
    const replaced = niri.windowEvent([], {
        WindowsChanged: { windows: [niriWindow(1, { is_focused: true }), niriWindow(2)] },
    });
    assert.equal(niri.focusedWindow(replaced)?.id, 1);
    const opened = niri.windowEvent(replaced, {
        WindowOpenedOrChanged: { window: niriWindow(3, { is_focused: true }) },
    });
    const focused = (state: niri.NiriWindow[]) => ids(state.filter((window) => window.is_focused));
    assert.deepEqual(ids(opened), [1, 2, 3]);
    assert.deepEqual(focused(opened), [3]);
    assert.equal(replaced[0]?.is_focused, true, "previous state is not mutated");
    const moved = niri.windowEvent(opened, { WindowFocusChanged: { id: 2 } });
    assert.deepEqual(focused(moved), [2]);
    assert.equal(niri.focusedWindow(niri.windowEvent(moved, { WindowFocusChanged: { id: null } })), null);
});

test("closing the focused window leaves nothing focused", () => {
    const state = [niriWindow(1), niriWindow(2, { is_focused: true })];
    const closed = niri.windowEvent(state, { WindowClosed: { id: 2 } });
    assert.deepEqual(ids(closed), [1]);
    assert.equal(niri.focusedWindow(closed), null);
});
