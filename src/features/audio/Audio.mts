export function audioIcon(volume: number, muted: boolean, headphones: boolean): string {
    if (muted) return "\uf026";
    if (headphones) return "\uf025";
    return ["\uf026", "\uf027", "\uf028"][Math.min(2, Math.floor(Math.max(0, volume) * 3))];
}

export function micIcon(muted: boolean): string {
    return muted ? "\uf131" : "\uf130";
}

/** Volume moved by `steps` 5% steps, kept in 0-1 and free of float drift. */
export function stepVolume(volume: number, steps: number): number {
    return Math.round(Math.max(0, Math.min(1, volume + steps * 0.05)) * 100) / 100;
}

/** Whole 120-unit wheel notches in `delta` plus what is left for the next event. */
export function wheelSteps(remainder: number, delta: number): { steps: number; remainder: number } {
    const total = remainder + delta;
    const steps = Math.trunc(total / 120);
    return { steps, remainder: total - steps * 120 };
}

/** The fields of a Quickshell PwNode the audio popup reads. */
export interface AudioNode {
    id: number;
    name: string;
    description: string;
    nickname: string;
    isSink: boolean;
    isStream: boolean;
    audio: object | null;
}

export type AudioSection = "output" | "input";

/**
 * A selectable audio popup row: the section's volume (`id` -1, with a
 * `header`) or one of its devices. Only primitives, so a Repeater row cannot
 * dangle when PipeWire deletes a node; `id` and `name` find the node again.
 */
export interface AudioRow {
    section: AudioSection;
    header: string;
    id: number;
    name: string;
    label: string;
}

/** Volume and device rows: output, then input; devices sorted by label. */
export function audioRows(nodes: ArrayLike<AudioNode>): AudioRow[] {
    const devices: AudioRow[] = [];
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (!node?.audio || node.isStream) continue;
        devices.push({
            section: node.isSink ? "output" : "input",
            header: "",
            id: node.id,
            name: node.name,
            label: node.nickname || node.description || node.name,
        });
    }
    devices.sort((a, b) => a.label.localeCompare(b.label));
    const rows: AudioRow[] = [];
    for (const section of ["output", "input"] as const) {
        const header = section === "output" ? "Output" : "Input";
        rows.push({ section, header, id: -1, name: "", label: header });
        for (const device of devices) if (device.section === section) rows.push(device);
    }
    return rows;
}

/** The node a row was taken from, if it still exists. */
export function audioRowNode<T extends AudioNode>(row: AudioRow, nodes: ArrayLike<T>): T | null {
    for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        if (node?.id === row.id && node.name === row.name) return node;
    }
    return null;
}
