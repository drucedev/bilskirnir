const agentNames = { claude: "Claude", codex: "Codex" };
/** Percentage from which a limit is shown as nearly used up. */
export const agentLimitHigh = 90;
function titleCase(text) {
    const words = typeof text === "string" ? text.replace(/_/g, " ") : "";
    return words.charAt(0).toUpperCase() + words.slice(1);
}
export function agentUsage(id) {
    return { id, login: null, plan: "", limits: [], problem: "" };
}
/** The subscription sign-in an agent's CLI saved, or null: none, unreadable, or an API key. */
export function agentLogin(id, text) {
    var _a, _b, _c;
    try {
        const file = JSON.parse(text);
        if (id === "claude") {
            const login = file.claudeAiOauth;
            if (!(login === null || login === void 0 ? void 0 : login.accessToken))
                return null;
            return {
                token: login.accessToken,
                account: (_a = login.accountUuid) !== null && _a !== void 0 ? _a : "",
                plan: titleCase(login.subscriptionType),
                expiresAt: (_b = login.expiresAt) !== null && _b !== void 0 ? _b : 0,
            };
        }
        const tokens = file.tokens;
        if (!(tokens === null || tokens === void 0 ? void 0 : tokens.access_token))
            return null;
        return { token: tokens.access_token, account: (_c = tokens.account_id) !== null && _c !== void 0 ? _c : "", plan: "", expiresAt: 0 };
    }
    catch (_d) {
        return null;
    }
}
/** The Claude sign-in pi keeps in its own auth.json, or null. It names neither account nor plan. */
export function piClaudeLogin(text) {
    var _a;
    try {
        const login = JSON.parse(text).anthropic;
        if ((login === null || login === void 0 ? void 0 : login.type) !== "oauth" || !login.access)
            return null;
        return { token: login.access, account: "", plan: "", expiresAt: (_a = login.expires) !== null && _a !== void 0 ? _a : 0 };
    }
    catch (_b) {
        return null;
    }
}
/** The CLI's own sign-in while it is valid, else a valid fallback. */
export function agentUsableLogin(own, fallback, now) {
    if (own && !agentLapsed(own, now))
        return own;
    if (fallback && !agentLapsed(fallback, now))
        return fallback;
    return own !== null && own !== void 0 ? own : fallback;
}
/** Takes over a sign-in read from disk; limits known to be another account's are dropped. */
export function agentSignIn(usage, login) {
    if (!login)
        return agentUsage(usage.id);
    const before = usage.login;
    if (before && (before.account === login.account || !before.account || !login.account)) {
        return Object.assign(Object.assign({}, usage), { login, plan: login.plan || usage.plan });
    }
    return { id: usage.id, login, plan: login.plan, limits: [], problem: "Checking limits…" };
}
export function agentLapsed(login, now) {
    return login.expiresAt > 0 && login.expiresAt <= now;
}
/** The usage request each agent's own CLI makes. */
export function agentRequest(id, login) {
    const headers = { Authorization: `Bearer ${login.token}`, Accept: "application/json" };
    if (id === "claude") {
        headers["anthropic-beta"] = "oauth-2025-04-20";
        return { url: "https://api.anthropic.com/api/oauth/usage", headers };
    }
    headers["ChatGPT-Account-Id"] = login.account;
    return { url: "https://chatgpt.com/backend-api/wham/usage", headers };
}
function agentLimit(label, percent, resetsAt) {
    if (typeof percent !== "number")
        return [];
    return [{ label, percent: Math.round(Math.max(0, Math.min(100, percent))), resetsAt: resetsAt || 0 }];
}
// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function claudeLimits(body) {
    var _a, _b, _c, _d, _e, _f;
    var _g;
    const limits = [
        ...agentLimit("Session", (_a = body.five_hour) === null || _a === void 0 ? void 0 : _a.utilization, Date.parse((_b = body.five_hour) === null || _b === void 0 ? void 0 : _b.resets_at)),
        ...agentLimit("Weekly", (_c = body.seven_day) === null || _c === void 0 ? void 0 : _c.utilization, Date.parse((_d = body.seven_day) === null || _d === void 0 ? void 0 : _d.resets_at)),
    ];
    // Allowances of a single model appear only in this list.
    for (const entry of (_g = body.limits) !== null && _g !== void 0 ? _g : []) {
        const model = (_f = (_e = entry.scope) === null || _e === void 0 ? void 0 : _e.model) === null || _f === void 0 ? void 0 : _f.display_name;
        if (model)
            limits.push(...agentLimit(model, entry.percent, Date.parse(entry.resets_at)));
    }
    return limits;
}
// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function codexLimits(body) {
    var _a, _b;
    const day = 24 * 60 * 60;
    const limits = [];
    for (const window of [(_a = body.rate_limit) === null || _a === void 0 ? void 0 : _a.primary_window, (_b = body.rate_limit) === null || _b === void 0 ? void 0 : _b.secondary_window]) {
        if (!window)
            continue;
        const seconds = window.limit_window_seconds;
        const label = seconds < day ? "Session" : seconds < 28 * day ? "Weekly" : "Monthly";
        limits.push(...agentLimit(label, window.used_percent, window.reset_at * 1000));
    }
    return limits;
}
/** Applies an answer to a usage request; status 0 means none came. A failure keeps the last limits. */
export function agentAnswer(usage, status, text) {
    const name = agentNames[usage.id];
    const failed = (problem) => (Object.assign(Object.assign({}, usage), { problem }));
    if (status === 0)
        return failed("No answer; retrying");
    if (status === 401 || status === 403)
        return failed(`Sign-in rejected; start ${name} to sign in`);
    if (status === 429)
        return failed("Asked too often; retrying later");
    if (status !== 200)
        return failed(`Usage check failed (${status})`);
    try {
        const body = JSON.parse(text);
        const limits = usage.id === "claude" ? claudeLimits(body) : codexLimits(body);
        const plan = titleCase(body.plan_type) || usage.plan;
        return Object.assign(Object.assign({}, usage), { plan, limits, problem: limits.length ? "" : "No limits reported" });
    }
    catch (_a) {
        return failed("Usage check failed");
    }
}
/** Time until a reset: the two largest units, rounded up to a minute. */
export function timeLeft(milliseconds) {
    const minutes = Math.ceil(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24)
        return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}
/** Signed-in agents for display. A window past its reset is dropped: its share is no longer known. */
export function agentRows(usages, now) {
    const rows = [];
    for (const { id, login, plan, limits, problem } of usages) {
        if (!login)
            continue;
        const name = agentNames[id];
        rows.push({
            name,
            plan,
            note: agentLapsed(login, now) ? `Sign-in lapsed; start ${name} to renew it` : problem,
            limits: limits
                .filter((limit) => !limit.resetsAt || limit.resetsAt > now)
                .map(({ label, percent, resetsAt }) => ({
                label,
                percent,
                left: resetsAt ? timeLeft(resetsAt - now) : "",
            })),
        });
    }
    return rows;
}
export function agentsNearLimit(rows) {
    return rows.some((row) => row.limits.some((limit) => limit.percent >= agentLimitHigh));
}
export function agentsTooltip(rows) {
    if (!rows.length)
        return "No signed-in agents";
    return rows
        .map((row) => {
        const limits = row.limits.map((limit) => `${limit.label} ${limit.percent}%`).join(", ");
        return `${row.name}: ${limits || row.note}`;
    })
        .join("\n");
}
