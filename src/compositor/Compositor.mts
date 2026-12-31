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

/** The running compositor. Niri wins, also with neither, when its adapter warns. */
export function compositor(niriSocket: string | null, hyprlandSignature: string | null): Compositor {
    return !niriSocket && hyprlandSignature ? "hyprland" : "niri";
}

/** The output the focused workspace is on, or "" before the first event. */
export function focusedOutput(workspaces: BarWorkspace[]): string {
    return workspaces.find((workspace) => workspace.is_focused)?.output ?? "";
}
