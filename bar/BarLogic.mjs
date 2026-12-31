// Pure bar logic. QML imports the compiled BarLogic.mjs; run `make build` after editing.
// Write Font Awesome icons (U+E000-U+F8FF) as \u escapes: editors and tools
// have silently dropped them as literal characters.
/** The running compositor. Niri wins, also with neither, when its adapter warns. */
export function compositor(niriSocket, hyprlandSignature) {
    return !niriSocket && hyprlandSignature ? "hyprland" : "niri";
}
export function audioIcon(volume, muted, headphones) {
    if (muted)
        return "\uf026";
    if (headphones)
        return "\uf025";
    return ["\uf026", "\uf027", "\uf028"][Math.min(2, Math.floor(Math.max(0, volume) * 3))];
}
export function micIcon(muted) {
    return muted ? "\uf131" : "\uf130";
}
/** Volume moved by `steps` 5% steps, kept in 0-1 and free of float drift. */
export function stepVolume(volume, steps) {
    return Math.round(Math.max(0, Math.min(1, volume + steps * 0.05)) * 100) / 100;
}
/** Whole 120-unit wheel notches in `delta` plus what is left for the next event. */
export function wheelSteps(remainder, delta) {
    const total = remainder + delta;
    const steps = Math.trunc(total / 120);
    return { steps, remainder: total - steps * 120 };
}
/** Volume and device rows: output, then input; devices sorted by label. */
export function audioRows(nodes) {
    const devices = [];
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!(node === null || node === void 0 ? void 0 : node.audio) || node.isStream)
            continue;
        devices.push({
            section: node.isSink ? "output" : "input",
            header: "",
            id: node.id,
            name: node.name,
            label: node.nickname || node.description || node.name,
        });
    }
    devices.sort((a, b) => a.label.localeCompare(b.label));
    const rows = [];
    for (const section of ["output", "input"]) {
        const header = section === "output" ? "Output" : "Input";
        rows.push({ section, header, id: -1, name: "", label: header });
        for (const device of devices)
            if (device.section === section)
                rows.push(device);
    }
    return rows;
}
/** The node a row was taken from, if it still exists. */
export function audioRowNode(row, nodes) {
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if ((node === null || node === void 0 ? void 0 : node.id) === row.id && node.name === row.name)
            return node;
    }
    return null;
}
// strength is Quickshell WifiNetwork.signalStrength (0.0-1.0), not a percentage.
// Five icons match Waybar format-icons: integer percent / 20, clamped to the last icon.
export function networkIcon(kind, strength) {
    if (kind === "wired")
        return "󰈀";
    if (kind === "off")
        return "󰤭";
    if (kind !== "wifi")
        return "󰤮";
    const percent = Math.round(Math.max(0, Math.min(1, strength)) * 100);
    return ["󰤯", "󰤟", "󰤢", "󰤥", "󰤨"][Math.min(4, Math.floor(percent / 20))];
}
export function networkTooltip(name, address, kind, radio) {
    const blocked = "Wi-Fi blocked by hardware switch";
    if (kind === "off")
        return radio.hardware ? "Wi-Fi off" : blocked;
    if (kind === "disconnected")
        return "Disconnected";
    const line = `${name}: ${address || "Reading IP address…"}`;
    if (kind !== "wired")
        return line;
    return `${line}\n${radio.hardware ? `Wi-Fi: ${radio.enabled ? "on" : "off"}` : blocked}`;
}
export function networkAddress(text) {
    var _a;
    const addresses = text
        .trim()
        .split("\n")
        .filter((line) => line.includes("/"));
    const address = (_a = addresses.find((line) => /^\d+\./.test(line))) !== null && _a !== void 0 ? _a : addresses[0];
    return address ? address.split("/")[0] : "No IP address";
}
/**
 * Named networks, connected first, then saved ones, then by signal and name.
 * open and enterprise are WifiSecurityType values: no password, and 802.1X
 * logins the popup cannot ask for.
 */
export function wifiRows(networks, open, enterprise) {
    const rows = [];
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (!(network === null || network === void 0 ? void 0 : network.name))
            continue;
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
    const rank = (row) => (row.connected ? 0 : row.known ? 1 : 2);
    return rows.sort((a, b) => rank(a) - rank(b) || b.signal - a.signal || a.name.localeCompare(b.name));
}
export function wifiNetwork(name, networks) {
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (network && name !== "" && network.name === name)
            return network;
    }
    return null;
}
/** What activating a network row does. */
export function wifiAction(row) {
    if (row.connected)
        return "disconnect";
    if (row.known || !row.secure)
        return "connect";
    return row.enterprise ? "unsupported" : "password";
}
export function workspaceEvent(state, event) {
    if (event.WorkspacesChanged) {
        return event.WorkspacesChanged.workspaces.slice().sort((a, b) => {
            var _a, _b;
            if (a.output !== b.output)
                return ((_a = a.output) !== null && _a !== void 0 ? _a : "").localeCompare((_b = b.output) !== null && _b !== void 0 ? _b : "");
            return a.idx - b.idx || a.id - b.id;
        });
    }
    if (event.WorkspaceActivated) {
        const activation = event.WorkspaceActivated;
        const target = state.find((workspace) => workspace.id === activation.id);
        if (!target)
            return state;
        return state.map((workspace) => (Object.assign(Object.assign({}, workspace), { is_active: workspace.output === target.output ? workspace.id === target.id : workspace.is_active, is_focused: activation.focused ? workspace.id === target.id : workspace.is_focused })));
    }
    if (event.WorkspaceUrgencyChanged) {
        const change = event.WorkspaceUrgencyChanged;
        return state.map((workspace) => workspace.id === change.id ? Object.assign(Object.assign({}, workspace), { is_urgent: change.urgent }) : workspace);
    }
    if (event.WorkspaceActiveWindowChanged) {
        const change = event.WorkspaceActiveWindowChanged;
        return state.map((workspace) => workspace.id === change.workspace_id
            ? Object.assign(Object.assign({}, workspace), { active_window_id: change.active_window_id }) : workspace);
    }
    return state;
}
// A focused WindowOpenedOrChanged means every other window lost focus. Layout
// events are ignored so resizing does not rebuild the window list.
export function windowEvent(state, event) {
    if (event.WindowsChanged)
        return event.WindowsChanged.windows.slice();
    if (event.WindowOpenedOrChanged) {
        const window = event.WindowOpenedOrChanged.window;
        if (!window)
            return state;
        const rest = state.filter((item) => item.id !== window.id);
        const next = window.is_focused ? rest.map((item) => (Object.assign(Object.assign({}, item), { is_focused: false }))) : rest;
        next.push(window);
        return next;
    }
    if (event.WindowClosed) {
        const closed = event.WindowClosed.id;
        return state.filter((item) => item.id !== closed);
    }
    if (event.WindowFocusChanged) {
        const id = event.WindowFocusChanged.id;
        return state.map((item) => (Object.assign(Object.assign({}, item), { is_focused: item.id === id })));
    }
    return state;
}
export function focusedWindow(windows) {
    var _a;
    return (_a = windows.find((window) => window.is_focused)) !== null && _a !== void 0 ? _a : null;
}
const isNumbered = (address) => /^\d+$/.test(address);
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
export function hyprlandChanged(event) {
    return hyprlandEvents.includes(event.split(">>")[0]);
}
/** What separates the replies to a batch. */
export const hyprlandDelimiter = "\n\n\n";
/** Requests in a snapshot; their replies follow those of the dispatches. */
export const hyprlandSnapshotSize = 3;
/** Runs dispatches, then snapshots; the empty last command delimits the final reply. */
export function hyprlandRequest(dispatches) {
    const actions = dispatches.map((action) => `dispatch ${action.replace(/[\\;]/g, "\\$&")}`);
    return `[[BATCH]]${actions.concat(["j/workspaces", "j/activeworkspace", "j/activewindow", ""]).join(";")}`;
}
/** Reads the snapshot replies. Numbers run across outputs, so they set the order. */
export function hyprlandState(replies) {
    var _a, _b;
    const all = JSON.parse(replies[0]);
    const focused = JSON.parse(replies[1]);
    const window = JSON.parse(replies[2]);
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
        if (isNumbered(a.id) && isNumbered(b.id))
            return Number(a.id) - Number(b.id);
        if (isNumbered(a.id) !== isNumbered(b.id))
            return isNumbered(a.id) ? -1 : 1;
        return a.id.localeCompare(b.id);
    });
    const hasWindow = window.class !== undefined;
    return {
        workspaces,
        focusedWindow: hasWindow ? { title: (_a = window.title) !== null && _a !== void 0 ? _a : null, app_id: (_b = window.class) !== null && _b !== void 0 ? _b : null } : null,
    };
}
// Slashes too: hyprctl reroutes requests that contain words such as /hyprpaper.
function luaString(text) {
    const escaped = text.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\//g, "\\047");
    return `"${escaped}"`;
}
/** The dispatch that focuses a workspace by address. */
export function hyprlandFocus(address) {
    return `hl.dsp.focus({ workspace = ${luaString(isNumbered(address) ? address : `name:${address}`)} })`;
}
export function appName(window, desktopName) {
    if (!window)
        return "";
    const fromDesktop = typeof desktopName === "string" ? desktopName.trim() : "";
    if (fromDesktop)
        return fromDesktop;
    const appId = typeof window.app_id === "string" ? window.app_id.trim() : "";
    if (appId)
        return appId;
    return typeof window.title === "string" ? window.title.trim() : "";
}
const workspaceLabels = new Map([
    ["terminal", "Ghostty"],
    ["code", "T3 Code, Zed, Grok"],
    ["apps", "X, Cliamp, Steam"],
    ["discord", "Discord"],
    ["browser", "Brave"],
]);
export function workspaceLabel(workspace) {
    var _a;
    return (_a = workspaceLabels.get(workspace.name)) !== null && _a !== void 0 ? _a : `Workspace ${workspace.name || workspace.idx}`;
}
// Use local calendar fields, then UTC arithmetic so DST cannot shift the week.
export function isoWeek(date) {
    const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
    const start = Date.UTC(day.getUTCFullYear(), 0, 1);
    return Math.ceil(((day.getTime() - start) / 86400000 + 1) / 7);
}
export function clockFormat(date, alternate) {
    if (!alternate)
        return "dddd HH:mm";
    const week = String(isoWeek(date)).padStart(2, "0");
    return `dd MMMM 'W${week}' yyyy`;
}
// local.json is optional and untracked: {"outputs": ["DP-5"]}. An empty file
// or no list means every output.
export function configuredOutputs(text) {
    if (!text.trim())
        return null;
    const config = JSON.parse(text);
    if (config === null || typeof config !== "object" || Array.isArray(config))
        throw new Error("local.json: expected an object");
    const outputs = config.outputs;
    if (outputs === undefined)
        return null;
    if (!Array.isArray(outputs) || !outputs.every((name) => typeof name === "string"))
        throw new Error("local.json: outputs must be a list of output names");
    return outputs;
}
export function showsBar(screenName, outputs) {
    return outputs === null || outputs.includes(screenName);
}
/** The output the focused workspace is on, or "" before the first event. */
export function focusedOutput(workspaces) {
    var _a;
    var _b;
    return (_b = (_a = workspaces.find((workspace) => workspace.is_focused)) === null || _a === void 0 ? void 0 : _a.output) !== null && _b !== void 0 ? _b : "";
}
// A keyboard summon follows focus, but only to outputs whose popup layer
// holds that popup; bar popups exist only on outputs with a bar.
export function popupOutput(focused, outputs) {
    var _a;
    return outputs.includes(focused) ? focused : ((_a = outputs[0]) !== null && _a !== void 0 ? _a : "");
}
// Centre a popup under its bar button, kept `margin` inside the screen edges.
export function popupX(anchorCenter, width, screenWidth, margin) {
    const x = Math.round(anchorCenter - width / 2);
    return Math.max(margin, Math.min(x, screenWidth - width - margin));
}
const firmwareAction = {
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
export const powerActions = [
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
export function powerAction(index, alt, session = "niri") {
    const action = powerActions[index];
    if ((action === null || action === void 0 ? void 0 : action.id) === "logout" && session === "hyprland")
        return Object.assign(Object.assign({}, action), { command: hyprlandLogout });
    return alt && (action === null || action === void 0 ? void 0 : action.id) === "reboot" ? firmwareAction : action;
}
/** The menu row a shortcut key selects, or -1. */
export function powerKeyIndex(text) {
    const key = text.toLowerCase();
    return key === "" ? -1 : powerActions.findIndex((action) => action.key === key);
}
/**
 * One activation of `action` while `armed` names the action awaiting
 * confirmation (or is ""): run it, or arm it for a second activation.
 */
export function powerStep(armed, action) {
    return !action.confirm || armed === action.id ? { run: true, armed: "" } : { run: false, armed: action.id };
}
export function powerLabel(action, armed) {
    return armed === action.id ? `${action.label}? Press again` : action.label;
}
/**
 * fzf-style score of query as a subsequence of text, or 0 for no match.
 * Matches at the start, at word starts, and in runs score higher; gaps cost.
 */
export function fuzzyScore(query, text) {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    if (q === "")
        return 1;
    let best = 0;
    for (let start = t.indexOf(q[0]); start !== -1; start = t.indexOf(q[0], start + 1)) {
        let score = 0;
        let last = -2;
        let qi = 0;
        for (let ti = start; qi < q.length && ti < t.length; ti++) {
            if (t[ti] !== q[qi])
                continue;
            score += 1;
            if (ti === last + 1)
                score += 4;
            if (ti === 0)
                score += 8;
            else if (!/[a-z0-9]/.test(t[ti - 1]) || (/[a-z]/.test(text[ti - 1]) && /[A-Z]/.test(text[ti])))
                score += 6;
            last = ti;
            qi++;
        }
        if (qi === q.length)
            best = Math.max(best, score - (last - start + 1 - q.length));
    }
    return Math.max(best, best > 0 ? 1 : 0);
}
// Names count fully; generic names, desktop IDs, and keywords less.
function appScore(term, entry) {
    let score = fuzzyScore(term, entry.name);
    const others = [entry.genericName, entry.id].concat(entry.keywords);
    for (const field of others)
        score = Math.max(score, Math.floor(fuzzyScore(term, field) * 0.7));
    return score;
}
/**
 * Visible entries matching every space-separated term, best match first, then
 * most launched, then by name. An empty query lists all, most launched first.
 */
export function launcherResults(entries, query, counts) {
    var _a;
    const terms = query
        .trim()
        .split(/\s+/)
        .filter((term) => term !== "");
    const scored = [];
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry || entry.noDisplay || !entry.name)
            continue;
        let score = 0;
        for (const term of terms) {
            const termScore = appScore(term, entry);
            if (termScore === 0) {
                score = -1;
                break;
            }
            score += termScore;
        }
        if (score < 0)
            continue;
        const row = { id: entry.id, name: entry.name, genericName: entry.genericName, icon: entry.icon };
        scored.push({ row, score, count: (_a = counts[entry.id]) !== null && _a !== void 0 ? _a : 0 });
    }
    scored.sort((a, b) => b.score - a.score || b.count - a.count || a.row.name.localeCompare(b.row.name));
    return scored.map((entry) => entry.row);
}
// Whole numbers worked out from exact ones are exact; anything else rounds.
function rounded(value, error) {
    const exact = error === 0 && Number.isSafeInteger(value);
    return { value, error: exact ? 0 : error + Math.abs(value) * Number.EPSILON };
}
function add(a, b) {
    const value = a.value + b.value;
    const part = value - a.value;
    const lost = Math.abs(a.value - (value - part) + (b.value - part));
    const error = a.error + b.error + lost;
    return Math.abs(value) <= error ? { value: 0, error: 0 } : { value, error };
}
function multiply(a, b) {
    return rounded(a.value * b.value, Math.abs(a.value) * b.error + Math.abs(b.value) * a.error);
}
function divide(a, b) {
    const value = a.value / b.value;
    if (a.error === 0 && b.error === 0 && a.value % b.value === 0)
        return { value, error: 0 };
    const error = (a.error + Math.abs(value) * b.error) / Math.abs(b.value);
    // Not `rounded`: a quotient can round to a whole number.
    return { value, error: error + Math.abs(value) * Number.EPSILON };
}
function power(a, b) {
    const value = a.value ** b.value;
    if (a.value === 0)
        return { value, error: 0 };
    const relative = Math.abs(b.value) * (a.error / Math.abs(a.value)) + Math.abs(Math.log(Math.abs(a.value))) * b.error;
    const exact = b.value >= 0 && Number.isInteger(b.value);
    return rounded(value, Math.abs(value) * (relative + (exact ? 0 : Number.EPSILON)));
}
function negate({ value, error }) {
    return { value: -value, error };
}
/** The result of a complete calculation, or "" for any other text, plain numbers included. */
export function calculate(text) {
    var _a;
    // Deeply nested pasted text would overflow the stack.
    if (text.length > 200)
        return "";
    const tokens = (_a = text.match(/\d+(?:[.,]\d+)?|[.,]\d+|\S/g)) !== null && _a !== void 0 ? _a : [];
    let next = 0;
    let operations = 0;
    let valid = true;
    // Checked at each step: `NaN ** 0` and `1 / Infinity` would hide a failure.
    const checked = (number) => {
        if (!Number.isFinite(number.value))
            valid = false;
        return number;
    };
    const take = (...symbols) => {
        if (!symbols.includes(tokens[next]))
            return false;
        next++;
        return true;
    };
    const operator = (...symbols) => {
        const found = take(...symbols);
        if (found)
            operations++;
        return found;
    };
    const atom = () => {
        var _a;
        if (take("(")) {
            const inner = sum();
            if (!take(")"))
                valid = false;
            return inner;
        }
        return checked(rounded(Number(((_a = tokens[next++]) !== null && _a !== void 0 ? _a : "?").replace(",", ".")), 0));
    };
    const signed = () => {
        if (take("-"))
            return negate(signed());
        const base = atom();
        return operator("^") ? checked(power(base, signed())) : base;
    };
    const product = () => {
        let result = signed();
        for (;;) {
            if (operator("*", "×", "x", "X"))
                result = checked(multiply(result, signed()));
            else if (operator("/", "÷"))
                result = checked(divide(result, signed()));
            else
                return result;
        }
    };
    // A declaration, since QML warns when `atom` uses a later const.
    function sum() {
        let result = product();
        for (;;) {
            if (operator("+"))
                result = checked(add(result, product()));
            else if (operator("-"))
                result = checked(add(result, negate(product())));
            else
                return result;
        }
    }
    const { value } = sum();
    if (!valid || next !== tokens.length || operations === 0)
        return "";
    return String(Number.isSafeInteger(value) ? value : Number(value.toPrecision(12)));
}
/** Reads `id|count` lines; a `.desktop` suffix on the id is dropped. */
export function parseLaunchCounts(text) {
    const counts = {};
    for (const line of text.split("\n")) {
        const match = /^(.+?)(?:\.desktop)?\|(\d+)$/.exec(line.trim());
        if (match)
            counts[match[1]] = Number(match[2]);
    }
    return counts;
}
export function formatLaunchCounts(counts) {
    return Object.keys(counts)
        .sort()
        .map((id) => `${id}|${counts[id]}\n`)
        .join("");
}
export function countLaunch(counts, id) {
    var _a;
    const next = Object.assign({}, counts);
    next[id] = ((_a = next[id]) !== null && _a !== void 0 ? _a : 0) + 1;
    return next;
}
/** The terminal for Terminal=true entries. */
export const terminal = ["ghostty", "-e"];
const shellQuote = (text) => `'${text.replace(/'/g, `'\\''`)}'`;
/**
 * Starts a desktop entry through Niri, so the app gets Niri's environment, not
 * the Nix-wrapped Quickshell's, and its own systemd scope. A shell stays as the
 * app's parent: Niri's spawn helper exits right after the app starts, which
 * kills apps that die with their parent, such as Nix FHS wrappers running
 * `bwrap --die-with-parent` (Discord). `; exit $?` keeps the shell from
 * exec'ing the app in its place.
 */
export function launchCommand(command, workingDirectory, inTerminal, session = "niri") {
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
export function wallpaperFiles(text) {
    return text
        .split("\n")
        .filter((line) => /\.(jpe?g|png|webp|gif)$/i.test(line))
        .sort();
}
/** The images `awww query` reports on any output. */
export function awwwImages(text) {
    const images = [];
    for (const line of text.split("\n")) {
        const match = /currently displaying: image: (.+)$/.exec(line);
        if (match && !images.includes(match[1]))
            images.push(match[1]);
    }
    return images;
}
/**
 * Moves a grid selection: horizontal steps wrap through the whole list,
 * vertical steps move a row and stop at the edges.
 */
export function gridStep(index, dx, dy, count, columns) {
    if (count === 0)
        return 0;
    if (dx !== 0)
        return (index + dx + count) % count;
    const next = index + dy * columns;
    return next >= 0 && next < count ? next : index;
}
/** A file:// URL for an absolute path, with every path segment encoded. */
export function fileUrl(path) {
    return `file://${path.split("/").map(encodeURIComponent).join("/")}`;
}
const agentNames = { claude: "Claude", codex: "Codex" };
/** Percentage from which a limit is shown as nearly used up. */
export const agentLimitHigh = 90;
function titleCase(text) {
    const words = typeof text === "string" ? text.replace(/_/g, " ") : "";
    return words.charAt(0).toUpperCase() + words.slice(1);
}
export function agentUsage(id) {
    return { id, login: null, plan: "", limits: [], problem: "" };
}
/** The subscription sign-in an agent's CLI saved, or null: none, unreadable, or an API key. */
export function agentLogin(id, text) {
    var _a, _b, _c;
    try {
        const file = JSON.parse(text);
        if (id === "claude") {
            const login = file.claudeAiOauth;
            if (!(login === null || login === void 0 ? void 0 : login.accessToken))
                return null;
            return {
                token: login.accessToken,
                account: (_a = login.accountUuid) !== null && _a !== void 0 ? _a : "",
                plan: titleCase(login.subscriptionType),
                expiresAt: (_b = login.expiresAt) !== null && _b !== void 0 ? _b : 0,
            };
        }
        const tokens = file.tokens;
        if (!(tokens === null || tokens === void 0 ? void 0 : tokens.access_token))
            return null;
        return { token: tokens.access_token, account: (_c = tokens.account_id) !== null && _c !== void 0 ? _c : "", plan: "", expiresAt: 0 };
    }
    catch (_d) {
        return null;
    }
}
/** The Claude sign-in pi keeps in its own auth.json, or null. It names neither account nor plan. */
export function piClaudeLogin(text) {
    var _a;
    try {
        const login = JSON.parse(text).anthropic;
        if ((login === null || login === void 0 ? void 0 : login.type) !== "oauth" || !login.access)
            return null;
        return { token: login.access, account: "", plan: "", expiresAt: (_a = login.expires) !== null && _a !== void 0 ? _a : 0 };
    }
    catch (_b) {
        return null;
    }
}
/** The CLI's own sign-in while it is valid, else a valid fallback. */
export function agentUsableLogin(own, fallback, now) {
    if (own && !agentLapsed(own, now))
        return own;
    if (fallback && !agentLapsed(fallback, now))
        return fallback;
    return own !== null && own !== void 0 ? own : fallback;
}
/** Takes over a sign-in read from disk; limits known to be another account's are dropped. */
export function agentSignIn(usage, login) {
    if (!login)
        return agentUsage(usage.id);
    const before = usage.login;
    if (before && (before.account === login.account || !before.account || !login.account)) {
        return Object.assign(Object.assign({}, usage), { login, plan: login.plan || usage.plan });
    }
    return { id: usage.id, login, plan: login.plan, limits: [], problem: "Checking limits…" };
}
export function agentLapsed(login, now) {
    return login.expiresAt > 0 && login.expiresAt <= now;
}
/** The usage request each agent's own CLI makes. */
export function agentRequest(id, login) {
    const headers = { Authorization: `Bearer ${login.token}`, Accept: "application/json" };
    if (id === "claude") {
        headers["anthropic-beta"] = "oauth-2025-04-20";
        return { url: "https://api.anthropic.com/api/oauth/usage", headers };
    }
    headers["ChatGPT-Account-Id"] = login.account;
    return { url: "https://chatgpt.com/backend-api/wham/usage", headers };
}
function agentLimit(label, percent, resetsAt) {
    if (typeof percent !== "number")
        return [];
    return [{ label, percent: Math.round(Math.max(0, Math.min(100, percent))), resetsAt: resetsAt || 0 }];
}
// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function claudeLimits(body) {
    var _a, _b, _c, _d, _e, _f;
    var _g;
    const limits = [
        ...agentLimit("Session", (_a = body.five_hour) === null || _a === void 0 ? void 0 : _a.utilization, Date.parse((_b = body.five_hour) === null || _b === void 0 ? void 0 : _b.resets_at)),
        ...agentLimit("Weekly", (_c = body.seven_day) === null || _c === void 0 ? void 0 : _c.utilization, Date.parse((_d = body.seven_day) === null || _d === void 0 ? void 0 : _d.resets_at)),
    ];
    // Allowances of a single model appear only in this list.
    for (const entry of (_g = body.limits) !== null && _g !== void 0 ? _g : []) {
        const model = (_f = (_e = entry.scope) === null || _e === void 0 ? void 0 : _e.model) === null || _f === void 0 ? void 0 : _f.display_name;
        if (model)
            limits.push(...agentLimit(model, entry.percent, Date.parse(entry.resets_at)));
    }
    return limits;
}
// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function codexLimits(body) {
    var _a, _b;
    const day = 24 * 60 * 60;
    const limits = [];
    for (const window of [(_a = body.rate_limit) === null || _a === void 0 ? void 0 : _a.primary_window, (_b = body.rate_limit) === null || _b === void 0 ? void 0 : _b.secondary_window]) {
        if (!window)
            continue;
        const seconds = window.limit_window_seconds;
        const label = seconds < day ? "Session" : seconds < 28 * day ? "Weekly" : "Monthly";
        limits.push(...agentLimit(label, window.used_percent, window.reset_at * 1000));
    }
    return limits;
}
/** Applies an answer to a usage request; status 0 means none came. A failure keeps the last limits. */
export function agentAnswer(usage, status, text) {
    const name = agentNames[usage.id];
    const failed = (problem) => (Object.assign(Object.assign({}, usage), { problem }));
    if (status === 0)
        return failed("No answer; retrying");
    if (status === 401 || status === 403)
        return failed(`Sign-in rejected; start ${name} to sign in`);
    if (status === 429)
        return failed("Asked too often; retrying later");
    if (status !== 200)
        return failed(`Usage check failed (${status})`);
    try {
        const body = JSON.parse(text);
        const limits = usage.id === "claude" ? claudeLimits(body) : codexLimits(body);
        const plan = titleCase(body.plan_type) || usage.plan;
        return Object.assign(Object.assign({}, usage), { plan, limits, problem: limits.length ? "" : "No limits reported" });
    }
    catch (_a) {
        return failed("Usage check failed");
    }
}
/** Time until a reset: the two largest units, rounded up to a minute. */
export function timeLeft(milliseconds) {
    const minutes = Math.ceil(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24)
        return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
/** Signed-in agents for display. A window past its reset is dropped: its share is no longer known. */
export function agentRows(usages, now) {
    const rows = [];
    for (const { id, login, plan, limits, problem } of usages) {
        if (!login)
            continue;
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
export function agentsNearLimit(rows) {
    return rows.some((row) => row.limits.some((limit) => limit.percent >= agentLimitHigh));
}
export function agentsTooltip(rows) {
    if (!rows.length)
        return "No signed-in agents";
    return rows
        .map((row) => {
        const limits = row.limits.map((limit) => `${limit.label} ${limit.percent}%`).join(", ");
        return `${row.name}: ${limits || row.note}`;
    })
        .join("\n");
}
