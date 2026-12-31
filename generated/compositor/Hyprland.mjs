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
export function luaString(text) {
    const escaped = text.replace(/["\\]/g, "\\$&").replace(/\n/g, "\\n").replace(/\r/g, "\\r").replace(/\//g, "\\047");
    return `"${escaped}"`;
}
/** The dispatch that focuses a workspace by address. */
export function hyprlandFocus(address) {
    return `hl.dsp.focus({ workspace = ${luaString(isNumbered(address) ? address : `name:${address}`)} })`;
}
