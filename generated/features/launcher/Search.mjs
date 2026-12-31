/**
 * fzf-style score of query as a subsequence of text, or 0 for no match.
 * Matches at the start, at word starts, and in runs score higher; gaps cost.
 */
export function fuzzyScore(query, text) {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    if (q === "")
        return 1;
    let best = 0;
    for (let start = t.indexOf(q[0]); start !== -1; start = t.indexOf(q[0], start + 1)) {
        let score = 0;
        let last = -2;
        let qi = 0;
        for (let ti = start; qi < q.length && ti < t.length; ti++) {
            if (t[ti] !== q[qi])
                continue;
            score += 1;
            if (ti === last + 1)
                score += 4;
            if (ti === 0)
                score += 8;
            else if (!/[a-z0-9]/.test(t[ti - 1]) || (/[a-z]/.test(text[ti - 1]) && /[A-Z]/.test(text[ti])))
                score += 6;
            last = ti;
            qi++;
        }
        if (qi === q.length)
            best = Math.max(best, score - (last - start + 1 - q.length));
    }
    return Math.max(best, best > 0 ? 1 : 0);
}
// Names count fully; generic names, desktop IDs, and keywords less.
function appScore(term, entry) {
    let score = fuzzyScore(term, entry.name);
    const others = [entry.genericName, entry.id].concat(entry.keywords);
    for (const field of others)
        score = Math.max(score, Math.floor(fuzzyScore(term, field) * 0.7));
    return score;
}
/**
 * Visible entries matching every space-separated term, best match first, then
 * most launched, then by name. An empty query lists all, most launched first.
 */
export function launcherResults(entries, query, counts) {
    var _a;
    const terms = query
        .trim()
        .split(/\s+/)
        .filter((term) => term !== "");
    const scored = [];
    for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        if (!entry || entry.noDisplay || !entry.name)
            continue;
        let score = 0;
        for (const term of terms) {
            const termScore = appScore(term, entry);
            if (termScore === 0) {
                score = -1;
                break;
            }
            score += termScore;
        }
        if (score < 0)
            continue;
        const row = { id: entry.id, name: entry.name, genericName: entry.genericName, icon: entry.icon };
        scored.push({ row, score, count: (_a = counts[entry.id]) !== null && _a !== void 0 ? _a : 0 });
    }
    scored.sort((a, b) => b.score - a.score || b.count - a.count || a.row.name.localeCompare(b.row.name));
    return scored.map((entry) => entry.row);
}
