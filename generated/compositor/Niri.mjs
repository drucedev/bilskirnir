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
