import type { BarWindow, BarWorkspace } from "../../compositor/Compositor.mts";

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
