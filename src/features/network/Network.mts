export type NetworkKind = "wired" | "wifi" | "off" | "disconnected";

/** NetworkManager's Wi-Fi switch and the rfkill hardware switch. */
export interface Radio {
    enabled: boolean;
    hardware: boolean;
}

// strength is Quickshell WifiNetwork.signalStrength (0.0-1.0), not a percentage.
// Five icons match Waybar format-icons: integer percent / 20, clamped to the last icon.
export function networkIcon(kind: NetworkKind, strength: number): string {
    if (kind === "wired") return "󰈀";
    if (kind === "off") return "󰤭";
    if (kind !== "wifi") return "󰤮";
    const percent = Math.round(Math.max(0, Math.min(1, strength)) * 100);
    return ["󰤯", "󰤟", "󰤢", "󰤥", "󰤨"][Math.min(4, Math.floor(percent / 20))];
}

export function networkTooltip(name: string, address: string, kind: NetworkKind, radio: Radio): string {
    const blocked = "Wi-Fi blocked by hardware switch";
    if (kind === "off") return radio.hardware ? "Wi-Fi off" : blocked;
    if (kind === "disconnected") return "Disconnected";
    const line = `${name}: ${address || "Reading IP address…"}`;
    if (kind !== "wired") return line;
    return `${line}\n${radio.hardware ? `Wi-Fi: ${radio.enabled ? "on" : "off"}` : blocked}`;
}

export function networkAddress(text: string): string {
    const addresses = text
        .trim()
        .split("\n")
        .filter((line) => line.includes("/"));
    const address = addresses.find((line) => /^\d+\./.test(line)) ?? addresses[0];
    return address ? address.split("/")[0] : "No IP address";
}

/** The fields of a Quickshell WifiNetwork the network popup uses. */
export interface WifiNetworkLike {
    name: string;
    signalStrength: number;
    connected: boolean;
    known: boolean;
    stateChanging: boolean;
    security: number;
}

/** A primitive snapshot of a Wi-Fi network; QML looks the object up by name. */
export interface WifiRow {
    name: string;
    signal: number;
    connected: boolean;
    known: boolean;
    busy: boolean;
    secure: boolean;
    enterprise: boolean;
}

export type WifiAction = "disconnect" | "connect" | "password" | "unsupported";

/**
 * Named networks, connected first, then saved ones, then by signal and name.
 * open and enterprise are WifiSecurityType values: no password, and 802.1X
 * logins the popup cannot ask for.
 */
export function wifiRows(
    networks: ArrayLike<WifiNetworkLike | null>,
    open: readonly number[],
    enterprise: readonly number[],
): WifiRow[] {
    const rows: WifiRow[] = [];
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (!network?.name) continue;
        rows.push({
            name: network.name,
            signal: network.signalStrength,
            connected: network.connected,
            known: network.known,
            busy: network.stateChanging,
            secure: !open.includes(network.security),
            enterprise: enterprise.includes(network.security),
        });
    }
    const rank = (row: WifiRow) => (row.connected ? 0 : row.known ? 1 : 2);
    return rows.sort((a, b) => rank(a) - rank(b) || b.signal - a.signal || a.name.localeCompare(b.name));
}

export function wifiNetwork<T extends WifiNetworkLike>(name: string, networks: ArrayLike<T | null>): T | null {
    for (let i = 0; i < networks.length; i++) {
        const network = networks[i];
        if (network && name !== "" && network.name === name) return network;
    }
    return null;
}

/** What activating a network row does. */
export function wifiAction(row: WifiRow): WifiAction {
    if (row.connected) return "disconnect";
    if (row.known || !row.secure) return "connect";
    return row.enterprise ? "unsupported" : "password";
}
