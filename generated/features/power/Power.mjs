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
