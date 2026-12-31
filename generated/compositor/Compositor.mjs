/** The running compositor. Niri wins, also with neither, when its adapter warns. */
export function compositor(niriSocket, hyprlandSignature) {
    return !niriSocket && hyprlandSignature ? "hyprland" : "niri";
}
/** The output the focused workspace is on, or "" before the first event. */
export function focusedOutput(workspaces) {
    var _a;
    var _b;
    return (_b = (_a = workspaces.find((workspace) => workspace.is_focused)) === null || _a === void 0 ? void 0 : _a.output) !== null && _b !== void 0 ? _b : "";
}
