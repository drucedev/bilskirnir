/** Reads `id|count` lines; a `.desktop` suffix on the id is dropped. */
export function parseLaunchCounts(text) {
    const counts = {};
    for (const line of text.split("\n")) {
        const match = /^(.+?)(?:\.desktop)?\|(\d+)$/.exec(line.trim());
        if (match)
            counts[match[1]] = Number(match[2]);
    }
    return counts;
}
export function formatLaunchCounts(counts) {
    return Object.keys(counts)
        .sort()
        .map((id) => `${id}|${counts[id]}\n`)
        .join("");
}
export function countLaunch(counts, id) {
    var _a;
    const next = Object.assign({}, counts);
    next[id] = ((_a = next[id]) !== null && _a !== void 0 ? _a : 0) + 1;
    return next;
}
