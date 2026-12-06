// Pure bar logic. QML imports the compiled BarLogic.mjs; run `make build` after editing.
// Write Font Awesome icons (U+E000-U+F8FF) as \u escapes: editors and tools
// have silently dropped them as literal characters.

export type NetworkKind = "wired" | "wifi" | "off" | "disconnected";

/** NetworkManager's Wi-Fi switch and the rfkill hardware switch. */
export interface Radio {
    enabled: boolean;
    hardware: boolean;
}

/** The fields of a Niri IPC workspace the bar uses. */
export interface Workspace {
    id: number;
    idx: number;
    name: string | null;
    output: string | null;
    is_active: boolean;
    is_focused: boolean;
    is_urgent: boolean;
    active_window_id: number | null;
}

/** The fields of a Niri IPC window the bar uses. */
export interface NiriWindow {
    id: number;
    title: string | null;
    app_id: string | null;
    is_focused: boolean;
}

/** Niri event-stream messages; each carries exactly one of these keys. */
export interface NiriEvent {
    WorkspacesChanged?: { workspaces: Workspace[] };
    WorkspaceActivated?: { id: number; focused: boolean };
    WorkspaceUrgencyChanged?: { id: number; urgent: boolean };
    WorkspaceActiveWindowChanged?: { workspace_id: number; active_window_id: number | null };
    WindowsChanged?: { windows: NiriWindow[] };
    WindowOpenedOrChanged?: { window: NiriWindow | null };
    WindowClosed?: { id: number };
    WindowFocusChanged?: { id: number | null };
}

interface CpuTimes {
    total: number;
    idle: number;
}

export type CpuSample = Record<string, CpuTimes>;

export function audioIcon(volume: number, muted: boolean, headphones: boolean): string {
    if (muted) return "\uf026";
    if (headphones) return "\uf025";
    return ["\uf026", "\uf027", "\uf028"][Math.min(2, Math.floor(Math.max(0, volume) * 3))];
}

export function micIcon(muted: boolean): string {
    return muted ? "\uf131" : "\uf130";
}

/** Volume moved by `steps` 5% steps, kept in 0-1 and free of float drift. */
export function stepVolume(volume: number, steps: number): number {
    return Math.round(Math.max(0, Math.min(1, volume + steps * 0.05)) * 100) / 100;
}

/** Whole 120-unit wheel notches in `delta` plus what is left for the next event. */
export function wheelSteps(remainder: number, delta: number): { steps: number; remainder: number } {
    const total = remainder + delta;
    const steps = Math.trunc(total / 120);
    return { steps, remainder: total - steps * 120 };
}

/** The fields of a Quickshell PwNode the audio popup reads. */
export interface AudioNode {
    id: number;
    name: string;
    description: string;
    nickname: string;
    isSink: boolean;
    isStream: boolean;
    audio: object | null;
}

export type AudioSection = "output" | "input";

/**
 * A selectable audio popup row: the section's volume (`id` -1, with a
 * `header`) or one of its devices. Only primitives, so a Repeater row cannot
 * dangle when PipeWire deletes a node; `id` and `name` find the node again.
 */
export interface AudioRow {
    section: AudioSection;
    header: string;
    id: number;
    name: string;
    label: string;
}

/** Volume and device rows: output, then input; devices sorted by label. */
export function audioRows(nodes: ArrayLike<AudioNode>): AudioRow[] {
    const devices: AudioRow[] = [];
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!node?.audio || node.isStream) continue;
        devices.push({
            section: node.isSink ? "output" : "input",
            header: "",
            id: node.id,
            name: node.name,
            label: node.nickname || node.description || node.name,
        });
    }
    devices.sort((a, b) => a.label.localeCompare(b.label));
    const rows: AudioRow[] = [];
    for (const section of ["output", "input"] as const) {
        const header = section === "output" ? "Output" : "Input";
        rows.push({ section, header, id: -1, name: "", label: header });
        for (const device of devices) if (device.section === section) rows.push(device);
    }
    return rows;
}

/** The node a row was taken from, if it still exists. */
export function audioRowNode<T extends AudioNode>(row: AudioRow, nodes: ArrayLike<T>): T | null {
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node?.id === row.id && node.name === row.name) return node;
    }
    return null;
}

// strength is Quickshell WifiNetwork.signalStrength (0.0-1.0), not a percentage.
// Five icons match Waybar format-icons: integer percent / 20, clamped to the last icon.
export function networkIcon(kind: NetworkKind, strength: number): string {
    if (kind === "wired") return "󰈀";
    if (kind === "off") return "󰤭";
    if (kind !== "wifi") return "󰤮";
    const percent = Math.round(Math.max(0, Math.min(1, strength)) * 100);
    return ["󰤯", "󰤟", "󰤢", "󰤥", "󰤨"][Math.min(4, Math.floor(percent / 20))];
}

export function networkTooltip(name: string, address: string, kind: NetworkKind, radio: Radio): string {
    const blocked = "Wi-Fi blocked by hardware switch";
    if (kind === "off") return radio.hardware ? "Wi-Fi off" : blocked;
    if (kind === "disconnected") return "Disconnected";
    const line = `${name}: ${address || "Reading IP address…"}`;
    if (kind !== "wired") return line;
    return `${line}\n${radio.hardware ? `Wi-Fi: ${radio.enabled ? "on" : "off"}` : blocked}`;
}

export function networkAddress(text: string): string {
    const addresses = text
        .trim()
        .split("\n")
        .filter((line) => line.includes("/"));
    const address = addresses.find((line) => /^\d+\./.test(line)) ?? addresses[0];
    return address ? address.split("/")[0] : "No IP address";
}

/** The fields of a Quickshell WifiNetwork the network popup uses. */
export interface WifiNetworkLike {
    name: string;
    signalStrength: number;
    connected: boolean;
    known: boolean;
    stateChanging: boolean;
    security: number;
}

/** A primitive snapshot of a Wi-Fi network; QML looks the object up by name. */
export interface WifiRow {
    name: string;
    signal: number;
    connected: boolean;
    known: boolean;
    busy: boolean;
    secure: boolean;
    enterprise: boolean;
}

export type WifiAction = "disconnect" | "connect" | "password" | "unsupported";

/**
 * Named networks, connected first, then saved ones, then by signal and name.
 * open and enterprise are WifiSecurityType values: no password, and 802.1X
 * logins the popup cannot ask for.
 */
export function wifiRows(
    networks: ArrayLike<WifiNetworkLike | null>,
    open: readonly number[],
    enterprise: readonly number[],
): WifiRow[] {
    const rows: WifiRow[] = [];
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (!network?.name) continue;
        rows.push({
            name: network.name,
            signal: network.signalStrength,
            connected: network.connected,
            known: network.known,
            busy: network.stateChanging,
            secure: !open.includes(network.security),
            enterprise: enterprise.includes(network.security),
        });
    }
    const rank = (row: WifiRow) => (row.connected ? 0 : row.known ? 1 : 2);
    return rows.sort((a, b) => rank(a) - rank(b) || b.signal - a.signal || a.name.localeCompare(b.name));
}

export function wifiNetwork<T extends WifiNetworkLike>(name: string, networks: ArrayLike<T | null>): T | null {
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (network && name !== "" && network.name === name) return network;
    }
    return null;
}

/** What activating a network row does. */
export function wifiAction(row: WifiRow): WifiAction {
    if (row.connected) return "disconnect";
    if (row.known || !row.secure) return "connect";
    return row.enterprise ? "unsupported" : "password";
}

export function cpuSample(text: string): CpuSample {
    const sample: CpuSample = {};
    for (const line of text.trim().split("\n")) {
        const fields = line.trim().split(/\s+/);
        if (!/^cpu\d*$/.test(fields[0]) || fields.length < 5) continue;
        // guest and guest_nice are already included in user and nice.
        const times = fields.slice(1, 9).map(Number);
        sample[fields[0]] = {
            total: times.reduce((sum, value) => sum + value, 0),
            idle: times[3] + (times[4] || 0),
        };
    }
    return sample;
}

export function cpuUsage(previous: CpuSample | null, current: CpuSample): string {
    const lines: string[] = [];
    for (const [name, now] of Object.entries(current)) {
        const before = previous?.[name];
        if (!before) continue;
        const total = now.total - before.total;
        const idle = now.idle - before.idle;
        if (total <= 0 || idle < 0) continue;
        const usage = Math.round(100 * Math.max(0, Math.min(1, 1 - idle / total)));
        lines.push(`${name === "cpu" ? "Total" : name}: ${usage}%`);
    }
    return lines.length ? lines.join("\n") : "CPU: collecting usage…";
}

export function workspaceEvent(state: Workspace[], event: NiriEvent): Workspace[] {
    if (event.WorkspacesChanged) {
        return event.WorkspacesChanged.workspaces.slice().sort((a, b) => {
            if (a.output !== b.output) return (a.output ?? "").localeCompare(b.output ?? "");
            return a.idx - b.idx || a.id - b.id;
        });
    }
    if (event.WorkspaceActivated) {
        const activation = event.WorkspaceActivated;
        const target = state.find((workspace) => workspace.id === activation.id);
        if (!target) return state;
        return state.map((workspace) => ({
            ...workspace,
            is_active: workspace.output === target.output ? workspace.id === target.id : workspace.is_active,
            is_focused: activation.focused ? workspace.id === target.id : workspace.is_focused,
        }));
    }
    if (event.WorkspaceUrgencyChanged) {
        const change = event.WorkspaceUrgencyChanged;
        return state.map((workspace) =>
            workspace.id === change.id ? { ...workspace, is_urgent: change.urgent } : workspace,
        );
    }
    if (event.WorkspaceActiveWindowChanged) {
        const change = event.WorkspaceActiveWindowChanged;
        return state.map((workspace) =>
            workspace.id === change.workspace_id
                ? { ...workspace, active_window_id: change.active_window_id }
                : workspace,
        );
    }
    return state;
}

// A focused WindowOpenedOrChanged means every other window lost focus. Layout
// events are ignored so resizing does not rebuild the window list.
export function windowEvent(state: NiriWindow[], event: NiriEvent): NiriWindow[] {
    if (event.WindowsChanged) return event.WindowsChanged.windows.slice();
    if (event.WindowOpenedOrChanged) {
        const window = event.WindowOpenedOrChanged.window;
        if (!window) return state;
        const rest = state.filter((item) => item.id !== window.id);
        const next = window.is_focused ? rest.map((item) => ({ ...item, is_focused: false })) : rest;
        next.push(window);
        return next;
    }
    if (event.WindowClosed) {
        const closed = event.WindowClosed.id;
        return state.filter((item) => item.id !== closed);
    }
    if (event.WindowFocusChanged) {
        const id = event.WindowFocusChanged.id;
        return state.map((item) => ({ ...item, is_focused: item.id === id }));
    }
    return state;
}

export function focusedWindow(windows: NiriWindow[]): NiriWindow | null {
    return windows.find((window) => window.is_focused) ?? null;
}

export function appName(window: NiriWindow | null, desktopName: unknown): string {
    if (!window) return "";
    const fromDesktop = typeof desktopName === "string" ? desktopName.trim() : "";
    if (fromDesktop) return fromDesktop;
    const appId = typeof window.app_id === "string" ? window.app_id.trim() : "";
    if (appId) return appId;
    return typeof window.title === "string" ? window.title.trim() : "";
}

const workspaceMarks = new Map<string | null, { icon: string; label: string }>([
    ["terminal", { icon: "\uf120", label: "Ghostty" }],
    ["code", { icon: "\uf121", label: "T3 Code, Zed, Grok" }],
    ["apps", { icon: "󰀻", label: "X, Cliamp, Steam" }],
    ["discord", { icon: "󰙯", label: "Discord" }],
    ["browser", { icon: "󰖟", label: "Brave" }],
]);

function workspaceMark(workspace: Workspace): { icon: string; label: string } | undefined {
    return workspaceMarks.get(workspace.name);
}

export function workspaceIcon(workspace: Workspace): string {
    const mark = workspaceMark(workspace);
    if (mark) return mark.icon;
    const name = workspace.name || String(workspace.idx);
    if (/^[1-9]$/.test(name)) return name;
    return workspace.idx >= 1 && workspace.idx <= 9 ? String(workspace.idx) : "\uf192";
}

export function workspaceLabel(workspace: Workspace): string {
    const mark = workspaceMark(workspace);
    return mark ? mark.label : `Workspace ${workspace.name || workspace.idx}`;
}

// Use local calendar fields, then UTC arithmetic so DST cannot shift the week.
export function isoWeek(date: Date): number {
    const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
    const start = Date.UTC(day.getUTCFullYear(), 0, 1);
    return Math.ceil(((day.getTime() - start) / 86400000 + 1) / 7);
}

export function clockFormat(date: Date, alternate: boolean): string {
    if (!alternate) return "dddd HH:mm";
    const week = String(isoWeek(date)).padStart(2, "0");
    return `dd MMMM 'W${week}' yyyy`;
}

// local.json is optional and untracked: {"outputs": ["DP-5"]}. An empty file
// or no list means every output.
export function configuredOutputs(text: string): string[] | null {
    if (!text.trim()) return null;
    const config: unknown = JSON.parse(text);
    if (config === null || typeof config !== "object" || Array.isArray(config))
        throw new Error("local.json: expected an object");
    const outputs: unknown = (config as { outputs?: unknown }).outputs;
    if (outputs === undefined) return null;
    if (!Array.isArray(outputs) || !outputs.every((name) => typeof name === "string"))
        throw new Error("local.json: outputs must be a list of output names");
    return outputs;
}

export function showsBar(screenName: string, outputs: string[] | null): boolean {
    return outputs === null || outputs.includes(screenName);
}

/** The output Niri's focused workspace is on, or "" before the first event. */
export function focusedOutput(workspaces: Workspace[]): string {
    return workspaces.find((workspace) => workspace.is_focused)?.output ?? "";
}

// Popups open on a bar's output; a keyboard summon follows focus, but only
// outputs with a bar can show one.
export function popupOutput(focused: string, barOutputs: string[]): string {
    return barOutputs.includes(focused) ? focused : (barOutputs[0] ?? "");
}

// Centre a popup under its bar button, kept `margin` inside the screen edges.
export function popupX(anchorCenter: number, width: number, screenWidth: number, margin: number): number {
    const x = Math.round(anchorCenter - width / 2);
    return Math.max(margin, Math.min(x, screenWidth - width - margin));
}

export type PowerActionId = "lock" | "suspend" | "logout" | "reboot" | "firmware" | "poweroff";

export interface PowerAction {
    id: PowerActionId;
    icon: string;
    label: string;
    /** Single-key shortcut while the power menu has the keyboard. */
    key: string;
    /** Destructive actions run on the second activation. */
    confirm: boolean;
    command: string[];
}

const firmwareAction: PowerAction = {
    id: "firmware",
    icon: "󰍛",
    label: "Firmware setup",
    key: "r",
    confirm: true,
    command: ["systemctl", "reboot", "--firmware-setup"],
};

// The power menu, top to bottom. With Alt held, Restart reboots into firmware
// setup instead. Suspend locks first: nothing else locks on sleep here.
export const powerActions: readonly PowerAction[] = [
    { id: "lock", icon: "󰌾", label: "Lock", key: "l", confirm: false, command: ["swaylock", "-f"] },
    {
        id: "suspend",
        icon: "󰒲",
        label: "Suspend",
        key: "s",
        confirm: false,
        command: ["sh", "-c", "swaylock -f && systemctl suspend"],
    },
    {
        id: "logout",
        icon: "󰍃",
        label: "Log out",
        key: "o",
        confirm: false,
        command: ["niri", "msg", "action", "quit", "--skip-confirmation"],
    },
    { id: "reboot", icon: "󰜉", label: "Restart", key: "r", confirm: true, command: ["systemctl", "reboot"] },
    { id: "poweroff", icon: "󰐥", label: "Power off", key: "p", confirm: true, command: ["systemctl", "poweroff"] },
];

export function powerAction(index: number, alt: boolean): PowerAction | undefined {
    const action = powerActions[index];
    return alt && action?.id === "reboot" ? firmwareAction : action;
}

/** The menu row a shortcut key selects, or -1. */
export function powerKeyIndex(text: string): number {
    const key = text.toLowerCase();
    return key === "" ? -1 : powerActions.findIndex((action) => action.key === key);
}

/**
 * One activation of `action` while `armed` names the action awaiting
 * confirmation (or is ""): run it, or arm it for a second activation.
 */
export function powerStep(armed: string, action: PowerAction): { run: boolean; armed: string } {
    return !action.confirm || armed === action.id ? { run: true, armed: "" } : { run: false, armed: action.id };
}

export function powerLabel(action: PowerAction, armed: string): string {
    return armed === action.id ? `${action.label}? Press again` : action.label;
}
