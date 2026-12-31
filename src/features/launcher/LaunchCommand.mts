import type { Compositor } from "../../compositor/Compositor.mts";
import { luaString } from "../../compositor/Hyprland.mts";

/** The terminal for Terminal=true entries. */
export const terminal: readonly string[] = ["ghostty", "-e"];

const shellQuote = (text: string) => `'${text.replace(/'/g, `'\\''`)}'`;

/**
 * Starts a desktop entry through Niri, so the app gets Niri's environment, not
 * the Nix-wrapped Quickshell's, and its own systemd scope. A shell stays as the
 * app's parent: Niri's spawn helper exits right after the app starts, which
 * kills apps that die with their parent, such as Nix FHS wrappers running
 * `bwrap --die-with-parent` (Discord). `; exit $?` keeps the shell from
 * exec'ing the app in its place.
 */
export function launchCommand(
    command: readonly string[],
    workingDirectory: string,
    inTerminal: boolean,
    session: Compositor = "niri",
): string[] {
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
