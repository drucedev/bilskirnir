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
