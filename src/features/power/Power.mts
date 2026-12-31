import type { Compositor } from "../../compositor/Compositor.mts";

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
