// Pure bar logic. QML imports the compiled BarLogic.mjs; run `make build` after editing.
// Write Font Awesome icons (U+E000-U+F8FF) as \u escapes: editors and tools
// have silently dropped them as literal characters.

export type NetworkKind = "wired" | "wifi" | "off" | "disconnected";

/** NetworkManager's Wi-Fi switch and the rfkill hardware switch. */
export interface Radio {
    enabled: boolean;
    hardware: boolean;
}

/** The compositors the bar can talk to. */
export type Compositor = "niri" | "hyprland";

/** A workspace as every compositor adapter lists it. */
export interface BarWorkspace {
    /** Stable handle for the adapter's `focus`. */
    id: number | string;
    /** What the bar shows. */
    idx: number | string;
    name: string | null;
    output: string | null;
    is_focused: boolean;
}

/** A focused window as every compositor adapter reports it. */
export interface BarWindow {
    title: string | null;
    app_id: string | null;
}

/** The fields of a Niri IPC workspace the bar uses. */
export interface Workspace extends BarWorkspace {
    id: number;
    idx: number;
    is_active: boolean;
    is_urgent: boolean;
    active_window_id: number | null;
}

/** The fields of a Niri IPC window the bar uses. */
export interface NiriWindow extends BarWindow {
    id: number;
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

/** The running compositor. Niri wins, also with neither, when its adapter warns. */
export function compositor(niriSocket: string | null, hyprlandSignature: string | null): Compositor {
    return !niriSocket && hyprlandSignature ? "hyprland" : "niri";
}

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

/** The fields of a `j/workspaces` entry the bar uses. */
interface HyprlandWorkspace {
    /** The number, or the name of an unnumbered workspace; events use it too. */
    address: string;
    name: string;
    monitor: string;
    type: string;
}

export interface HyprlandState {
    workspaces: BarWorkspace[];
    focusedWindow: BarWindow | null;
}

const isNumbered = (address: string) => /^\d+$/.test(address);

// Events after which Hyprland's workspaces, focus, or focused window may differ.
const hyprlandEvents = [
    "workspacev2",
    "focusedmonv2",
    "activewindowv2",
    "createworkspacev2",
    "destroyworkspacev2",
    "moveworkspacev2",
    "renameworkspace",
    "changeworkspaceid",
    "monitoraddedv2",
    "monitorremovedv2",
    "configreloaded",
];

/** Whether a `name>>data` event line calls for a new snapshot. */
export function hyprlandChanged(event: string): boolean {
    return hyprlandEvents.includes(event.split(">>")[0]);
}

/** What separates the replies to a batch. */
export const hyprlandDelimiter = "\n\n\n";

/** Requests in a snapshot; their replies follow those of the dispatches. */
export const hyprlandSnapshotSize = 3;

/** Runs dispatches, then snapshots; the empty last command delimits the final reply. */
export function hyprlandRequest(dispatches: readonly string[]): string {
    const actions = dispatches.map((action) => `dispatch ${action.replace(/[\\;]/g, "\\$&")}`);
    return `[[BATCH]]${actions.concat(["j/workspaces", "j/activeworkspace", "j/activewindow", ""]).join(";")}`;
}

/** Reads the snapshot replies. Numbers run across outputs, so they set the order. */
export function hyprlandState(replies: readonly string[]): HyprlandState {
    const all: HyprlandWorkspace[] = JSON.parse(replies[0]);
    const focused: { address?: string } = JSON.parse(replies[1]);
    const window: { class?: string; title?: string } = JSON.parse(replies[2]);
    const workspaces = all
        .filter((workspace) => workspace.type !== "special")
        .map((workspace) => ({
            id: workspace.address,
            idx: workspace.address,
            name: workspace.name,
            output: workspace.monitor === "?" ? null : workspace.monitor,
            is_focused: workspace.address === focused.address,
        }));
    workspaces.sort((a, b) => {
        if (isNumbered(a.id) && isNumbered(b.id)) return Number(a.id) - Number(b.id);
        if (isNumbered(a.id) !== isNumbered(b.id)) return isNumbered(a.id) ? -1 : 1;
        return a.id.localeCompare(b.id);
    });
    const hasWindow = window.class !== undefined;
    return {
        workspaces,
        focusedWindow: hasWindow ? { title: window.title ?? null, app_id: window.class ?? null } : null,
    };
}

// Slashes too: hyprctl reroutes requests that contain words such as /hyprpaper.
function luaString(text: string): string {
    const escaped = text.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\//g, "\\047");
    return `"${escaped}"`;
}

/** The dispatch that focuses a workspace by address. */
export function hyprlandFocus(address: string): string {
    return `hl.dsp.focus({ workspace = ${luaString(isNumbered(address) ? address : `name:${address}`)} })`;
}

export function appName(window: BarWindow | null, desktopName: unknown): string {
    if (!window) return "";
    const fromDesktop = typeof desktopName === "string" ? desktopName.trim() : "";
    if (fromDesktop) return fromDesktop;
    const appId = typeof window.app_id === "string" ? window.app_id.trim() : "";
    if (appId) return appId;
    return typeof window.title === "string" ? window.title.trim() : "";
}

const workspaceLabels = new Map<string | null, string>([
    ["terminal", "Ghostty"],
    ["code", "T3 Code, Zed, Grok"],
    ["apps", "X, Cliamp, Steam"],
    ["discord", "Discord"],
    ["browser", "Brave"],
]);

export function workspaceLabel(workspace: BarWorkspace): string {
    return workspaceLabels.get(workspace.name) ?? `Workspace ${workspace.name || workspace.idx}`;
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

/** The output the focused workspace is on, or "" before the first event. */
export function focusedOutput(workspaces: BarWorkspace[]): string {
    return workspaces.find((workspace) => workspace.is_focused)?.output ?? "";
}

// A keyboard summon follows focus, but only to outputs whose popup layer
// holds that popup; bar popups exist only on outputs with a bar.
export function popupOutput(focused: string, outputs: string[]): string {
    return outputs.includes(focused) ? focused : (outputs[0] ?? "");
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

const hyprlandLogout = ["hyprctl", "dispatch", "hl.dsp.exit()"];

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

export function powerAction(index: number, alt: boolean, session: Compositor = "niri"): PowerAction | undefined {
    const action = powerActions[index];
    if (action?.id === "logout" && session === "hyprland") return { ...action, command: hyprlandLogout };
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

/** The fields of a Quickshell DesktopEntry the launcher uses. */
export interface AppEntry {
    id: string;
    name: string;
    genericName: string;
    icon: string;
    keywords: readonly string[];
    noDisplay: boolean;
}

/** A primitive snapshot of a launcher result; QML looks the entry up by id. */
export interface AppRow {
    id: string;
    name: string;
    genericName: string;
    icon: string;
}

/** Launches per desktop entry id. */
export type LaunchCounts = Record<string, number>;

/**
 * fzf-style score of query as a subsequence of text, or 0 for no match.
 * Matches at the start, at word starts, and in runs score higher; gaps cost.
 */
export function fuzzyScore(query: string, text: string): number {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    if (q === "") return 1;
    let best = 0;
    for (let start = t.indexOf(q[0]); start !== -1; start = t.indexOf(q[0], start + 1)) {
        let score = 0;
        let last = -2;
        let qi = 0;
        for (let ti = start; qi < q.length && ti < t.length; ti++) {
            if (t[ti] !== q[qi]) continue;
            score += 1;
            if (ti === last + 1) score += 4;
            if (ti === 0) score += 8;
            else if (!/[a-z0-9]/.test(t[ti - 1]) || (/[a-z]/.test(text[ti - 1]) && /[A-Z]/.test(text[ti]))) score += 6;
            last = ti;
            qi++;
        }
        if (qi === q.length) best = Math.max(best, score - (last - start + 1 - q.length));
    }
    return Math.max(best, best > 0 ? 1 : 0);
}

// Names count fully; generic names, desktop IDs, and keywords less.
function appScore(term: string, entry: AppEntry): number {
    let score = fuzzyScore(term, entry.name);
    const others = [entry.genericName, entry.id].concat(entry.keywords);
    for (const field of others) score = Math.max(score, Math.floor(fuzzyScore(term, field) * 0.7));
    return score;
}

/**
 * Visible entries matching every space-separated term, best match first, then
 * most launched, then by name. An empty query lists all, most launched first.
 */
export function launcherResults(entries: ArrayLike<AppEntry | null>, query: string, counts: LaunchCounts): AppRow[] {
    const terms = query
        .trim()
        .split(/\s+/)
        .filter((term) => term !== "");
    const scored: { row: AppRow; score: number; count: number }[] = [];
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry || entry.noDisplay || !entry.name) continue;
        let score = 0;
        for (const term of terms) {
            const termScore = appScore(term, entry);
            if (termScore === 0) {
                score = -1;
                break;
            }
            score += termScore;
        }
        if (score < 0) continue;
        const row = { id: entry.id, name: entry.name, genericName: entry.genericName, icon: entry.icon };
        scored.push({ row, score, count: counts[entry.id] ?? 0 });
    }
    scored.sort((a, b) => b.score - a.score || b.count - a.count || a.row.name.localeCompare(b.row.name));
    return scored.map((entry) => entry.row);
}

/** A number with a bound on its rounding error, which tells a real difference from float noise. */
interface Approximate {
    value: number;
    error: number;
}

// Whole numbers worked out from exact ones are exact; anything else rounds.
function rounded(value: number, error: number): Approximate {
    const exact = error === 0 && Number.isSafeInteger(value);
    return { value, error: exact ? 0 : error + Math.abs(value) * Number.EPSILON };
}

function add(a: Approximate, b: Approximate): Approximate {
    const value = a.value + b.value;
    const part = value - a.value;
    const lost = Math.abs(a.value - (value - part) + (b.value - part));
    const error = a.error + b.error + lost;
    return Math.abs(value) <= error ? { value: 0, error: 0 } : { value, error };
}

function multiply(a: Approximate, b: Approximate): Approximate {
    return rounded(a.value * b.value, Math.abs(a.value) * b.error + Math.abs(b.value) * a.error);
}

function divide(a: Approximate, b: Approximate): Approximate {
    const value = a.value / b.value;
    if (a.error === 0 && b.error === 0 && a.value % b.value === 0) return { value, error: 0 };
    const error = (a.error + Math.abs(value) * b.error) / Math.abs(b.value);
    // Not `rounded`: a quotient can round to a whole number.
    return { value, error: error + Math.abs(value) * Number.EPSILON };
}

function power(a: Approximate, b: Approximate): Approximate {
    const value = a.value ** b.value;
    if (a.value === 0) return { value, error: 0 };
    const relative =
        Math.abs(b.value) * (a.error / Math.abs(a.value)) + Math.abs(Math.log(Math.abs(a.value))) * b.error;
    const exact = b.value >= 0 && Number.isInteger(b.value);
    return rounded(value, Math.abs(value) * (relative + (exact ? 0 : Number.EPSILON)));
}

function negate({ value, error }: Approximate): Approximate {
    return { value: -value, error };
}

/** The result of a complete calculation, or "" for any other text, plain numbers included. */
export function calculate(text: string): string {
    // Deeply nested pasted text would overflow the stack.
    if (text.length > 200) return "";
    const tokens = text.match(/\d+(?:[.,]\d+)?|[.,]\d+|\S/g) ?? [];
    let next = 0;
    let operations = 0;
    let valid = true;
    // Checked at each step: `NaN ** 0` and `1 / Infinity` would hide a failure.
    const checked = (number: Approximate): Approximate => {
        if (!Number.isFinite(number.value)) valid = false;
        return number;
    };
    const take = (...symbols: string[]): boolean => {
        if (!symbols.includes(tokens[next])) return false;
        next++;
        return true;
    };
    const operator = (...symbols: string[]): boolean => {
        const found = take(...symbols);
        if (found) operations++;
        return found;
    };
    const atom = (): Approximate => {
        if (take("(")) {
            const inner = sum();
            if (!take(")")) valid = false;
            return inner;
        }
        return checked(rounded(Number((tokens[next++] ?? "?").replace(",", ".")), 0));
    };
    const signed = (): Approximate => {
        if (take("-")) return negate(signed());
        const base = atom();
        return operator("^") ? checked(power(base, signed())) : base;
    };
    const product = (): Approximate => {
        let result = signed();
        for (;;) {
            if (operator("*", "×", "x", "X")) result = checked(multiply(result, signed()));
            else if (operator("/", "÷")) result = checked(divide(result, signed()));
            else return result;
        }
    };
    // A declaration, since QML warns when `atom` uses a later const.
    function sum(): Approximate {
        let result = product();
        for (;;) {
            if (operator("+")) result = checked(add(result, product()));
            else if (operator("-")) result = checked(add(result, negate(product())));
            else return result;
        }
    }
    const { value } = sum();
    if (!valid || next !== tokens.length || operations === 0) return "";
    return String(Number.isSafeInteger(value) ? value : Number(value.toPrecision(12)));
}

/** Reads `id|count` lines; a `.desktop` suffix on the id is dropped. */
export function parseLaunchCounts(text: string): LaunchCounts {
    const counts: LaunchCounts = {};
    for (const line of text.split("\n")) {
        const match = /^(.+?)(?:\.desktop)?\|(\d+)$/.exec(line.trim());
        if (match) counts[match[1]] = Number(match[2]);
    }
    return counts;
}

export function formatLaunchCounts(counts: LaunchCounts): string {
    return Object.keys(counts)
        .sort()
        .map((id) => `${id}|${counts[id]}\n`)
        .join("");
}

export function countLaunch(counts: LaunchCounts, id: string): LaunchCounts {
    const next: LaunchCounts = Object.assign({}, counts);
    next[id] = (next[id] ?? 0) + 1;
    return next;
}

/** The terminal for Terminal=true entries. */
export const terminal: readonly string[] = ["ghostty", "-e"];

const shellQuote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`;

/**
 * Starts a desktop entry through Niri, so the app gets Niri's environment, not
 * the Nix-wrapped Quickshell's, and its own systemd scope. A shell stays as the
 * app's parent: Niri's spawn helper exits right after the app starts, which
 * kills apps that die with their parent, such as Nix FHS wrappers running
 * `bwrap --die-with-parent` (Discord). `; exit $?` keeps the shell from
 * exec'ing the app in its place.
 */
export function launchCommand(
    command: readonly string[],
    workingDirectory: string,
    inTerminal: boolean,
    session: Compositor = "niri",
): string[] {
    const argv = (inTerminal ? terminal : []).concat(command);
    if (session === "hyprland") {
        // Hyprland is the shell's parent and stays, so the app can replace the shell.
        const cd = workingDirectory ? `cd ${shellQuote(workingDirectory)} && ` : "";
        const script = `${cd}exec ${argv.map(shellQuote).join(" ")}`;
        return ["hyprctl", "dispatch", `hl.dsp.exec_cmd(${luaString(script)})`];
    }
    const run = workingDirectory
        ? ["sh", "-c", 'cd "$1" && shift && "$@"; exit $?', "sh", workingDirectory]
        : ["sh", "-c", '"$@"; exit $?', "sh"];
    return ["niri", "msg", "action", "spawn", "--"].concat(run, argv);
}

/** Image paths relative to the wallpaper directory, from `find -printf '%P\\n'`, sorted. */
export function wallpaperFiles(text: string): string[] {
    return text
        .split("\n")
        .filter((line) => /\.(jpe?g|png|webp|gif)$/i.test(line))
        .sort();
}

/** The images `awww query` reports on any output. */
export function awwwImages(text: string): string[] {
    const images: string[] = [];
    for (const line of text.split("\n")) {
        const match = /currently displaying: image: (.+)$/.exec(line);
        if (match && !images.includes(match[1])) images.push(match[1]);
    }
    return images;
}

/**
 * Moves a grid selection: horizontal steps wrap through the whole list,
 * vertical steps move a row and stop at the edges.
 */
export function gridStep(index: number, dx: number, dy: number, count: number, columns: number): number {
    if (count === 0) return 0;
    if (dx !== 0) return (index + dx + count) % count;
    const next = index + dy * columns;
    return next >= 0 && next < count ? next : index;
}

/** A file:// URL for an absolute path, with every path segment encoded. */
export function fileUrl(path: string): string {
    return `file://${path.split("/").map(encodeURIComponent).join("/")}`;
}

/** Coding agents whose subscription limits the agents popup can show. */
export type AgentId = "claude" | "codex";

export interface AgentLogin {
    token: string;
    account: string;
    plan: string;
    /** Epoch milliseconds; 0 when the sign-in file does not say. */
    expiresAt: number;
}

export interface AgentLimit {
    label: string;
    /** Share used, 0-100. */
    percent: number;
    /** Epoch milliseconds; 0 when the window has not started. */
    resetsAt: number;
}

/** What is known about one agent: its sign-in, last limits, and why they may be old. */
export interface AgentUsage {
    id: AgentId;
    login: AgentLogin | null;
    plan: string;
    limits: AgentLimit[];
    problem: string;
}

export interface AgentRow {
    name: string;
    plan: string;
    note: string;
    limits: { label: string; percent: number; left: string }[];
}

const agentNames: Record<AgentId, string> = { claude: "Claude", codex: "Codex" };

/** Percentage from which a limit is shown as nearly used up. */
export const agentLimitHigh = 90;

function titleCase(text: unknown): string {
    const words = typeof text === "string" ? text.replace(/_/g, " ") : "";
    return words.charAt(0).toUpperCase() + words.slice(1);
}

export function agentUsage(id: AgentId): AgentUsage {
    return { id, login: null, plan: "", limits: [], problem: "" };
}

/** The subscription sign-in an agent's CLI saved, or null: none, unreadable, or an API key. */
export function agentLogin(id: AgentId, text: string): AgentLogin | null {
    try {
        const file = JSON.parse(text);
        if (id === "claude") {
            const login = file.claudeAiOauth;
            if (!login?.accessToken) return null;
            return {
                token: login.accessToken,
                account: login.accountUuid ?? "",
                plan: titleCase(login.subscriptionType),
                expiresAt: login.expiresAt ?? 0,
            };
        }
        const tokens = file.tokens;
        if (!tokens?.access_token) return null;
        return { token: tokens.access_token, account: tokens.account_id ?? "", plan: "", expiresAt: 0 };
    } catch {
        return null;
    }
}

/** The Claude sign-in pi keeps in its own auth.json, or null. It names neither account nor plan. */
export function piClaudeLogin(text: string): AgentLogin | null {
    try {
        const login = JSON.parse(text).anthropic;
        if (login?.type !== "oauth" || !login.access) return null;
        return { token: login.access, account: "", plan: "", expiresAt: login.expires ?? 0 };
    } catch {
        return null;
    }
}

/** The CLI's own sign-in while it is valid, else a valid fallback. */
export function agentUsableLogin(own: AgentLogin | null, fallback: AgentLogin | null, now: number): AgentLogin | null {
    if (own && !agentLapsed(own, now)) return own;
    if (fallback && !agentLapsed(fallback, now)) return fallback;
    return own ?? fallback;
}

/** Takes over a sign-in read from disk; limits known to be another account's are dropped. */
export function agentSignIn(usage: AgentUsage, login: AgentLogin | null): AgentUsage {
    if (!login) return agentUsage(usage.id);
    const before = usage.login;
    if (before && (before.account === login.account || !before.account || !login.account)) {
        return { ...usage, login, plan: login.plan || usage.plan };
    }
    return { id: usage.id, login, plan: login.plan, limits: [], problem: "Checking limits…" };
}

export function agentLapsed(login: AgentLogin, now: number): boolean {
    return login.expiresAt > 0 && login.expiresAt <= now;
}

/** The usage request each agent's own CLI makes. */
export function agentRequest(id: AgentId, login: AgentLogin): { url: string; headers: Record<string, string> } {
    const headers: Record<string, string> = { Authorization: `Bearer ${login.token}`, Accept: "application/json" };
    if (id === "claude") {
        headers["anthropic-beta"] = "oauth-2025-04-20";
        return { url: "https://api.anthropic.com/api/oauth/usage", headers };
    }
    headers["ChatGPT-Account-Id"] = login.account;
    return { url: "https://chatgpt.com/backend-api/wham/usage", headers };
}

function agentLimit(label: string, percent: unknown, resetsAt: number): AgentLimit[] {
    if (typeof percent !== "number") return [];
    return [{ label, percent: Math.round(Math.max(0, Math.min(100, percent))), resetsAt: resetsAt || 0 }];
}

// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function claudeLimits(body: any): AgentLimit[] {
    const limits = [
        ...agentLimit("Session", body.five_hour?.utilization, Date.parse(body.five_hour?.resets_at)),
        ...agentLimit("Weekly", body.seven_day?.utilization, Date.parse(body.seven_day?.resets_at)),
    ];
    // Allowances of a single model appear only in this list.
    for (const entry of body.limits ?? []) {
        const model = entry.scope?.model?.display_name;
        if (model) limits.push(...agentLimit(model, entry.percent, Date.parse(entry.resets_at)));
    }
    return limits;
}

// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function codexLimits(body: any): AgentLimit[] {
    const day = 24 * 60 * 60;
    const limits: AgentLimit[] = [];
    for (const window of [body.rate_limit?.primary_window, body.rate_limit?.secondary_window]) {
        if (!window) continue;
        const seconds = window.limit_window_seconds;
        const label = seconds < day ? "Session" : seconds < 28 * day ? "Weekly" : "Monthly";
        limits.push(...agentLimit(label, window.used_percent, window.reset_at * 1000));
    }
    return limits;
}

/** Applies an answer to a usage request; status 0 means none came. A failure keeps the last limits. */
export function agentAnswer(usage: AgentUsage, status: number, text: string): AgentUsage {
    const name = agentNames[usage.id];
    const failed = (problem: string): AgentUsage => ({ ...usage, problem });
    if (status === 0) return failed("No answer; retrying");
    if (status === 401 || status === 403) return failed(`Sign-in rejected; start ${name} to sign in`);
    if (status === 429) return failed("Asked too often; retrying later");
    if (status !== 200) return failed(`Usage check failed (${status})`);
    try {
        const body = JSON.parse(text);
        const limits = usage.id === "claude" ? claudeLimits(body) : codexLimits(body);
        const plan = titleCase(body.plan_type) || usage.plan;
        return { ...usage, plan, limits, problem: limits.length ? "" : "No limits reported" };
    } catch {
        return failed("Usage check failed");
    }
}

/** Time until a reset: the two largest units, rounded up to a minute. */
export function timeLeft(milliseconds: number): string {
    const minutes = Math.ceil(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** Signed-in agents for display. A window past its reset is dropped: its share is no longer known. */
export function agentRows(usages: AgentUsage[], now: number): AgentRow[] {
    const rows: AgentRow[] = [];
    for (const { id, login, plan, limits, problem } of usages) {
        if (!login) continue;
        const name = agentNames[id];
        rows.push({
            name,
            plan,
            note: agentLapsed(login, now) ? `Sign-in lapsed; start ${name} to renew it` : problem,
            limits: limits
                .filter((limit) => !limit.resetsAt || limit.resetsAt > now)
                .map(({ label, percent, resetsAt }) => ({
                    label,
                    percent,
                    left: resetsAt ? timeLeft(resetsAt - now) : "",
                })),
        });
    }
    return rows;
}

export function agentsNearLimit(rows: AgentRow[]): boolean {
    return rows.some((row) => row.limits.some((limit) => limit.percent >= agentLimitHigh));
}

export function agentsTooltip(rows: AgentRow[]): string {
    if (!rows.length) return "No signed-in agents";
    return rows
        .map((row) => {
            const limits = row.limits.map((limit) => `${limit.label} ${limit.percent}%`).join(", ");
            return `${row.name}: ${limits || row.note}`;
        })
        .join("\n");
}
