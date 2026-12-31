import type { BarWindow, BarWorkspace } from "./Compositor.mts";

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
