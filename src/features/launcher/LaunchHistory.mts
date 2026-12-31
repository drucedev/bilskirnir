/** Launches per desktop entry id. */
export type LaunchCounts = Record<string, number>;

/** Reads `id|count` lines; a `.desktop` suffix on the id is dropped. */
export function parseLaunchCounts(text: string): LaunchCounts {
    const counts: LaunchCounts = {};
    for (const line of text.split("\n")) {
        const match = /^(.+?)(?:\.desktop)?\|(\d+)$/.exec(line.trim());
        if (match) counts[match[1]] = Number(match[2]);
    }
    return counts;
}

export function formatLaunchCounts(counts: LaunchCounts): string {
    return Object.keys(counts)
        .sort()
        .map((id) => `${id}|${counts[id]}\n`)
        .join("");
}

export function countLaunch(counts: LaunchCounts, id: string): LaunchCounts {
    const next: LaunchCounts = Object.assign({}, counts);
    next[id] = (next[id] ?? 0) + 1;
    return next;
}
