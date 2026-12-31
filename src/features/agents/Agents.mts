/** Coding agents whose subscription limits the agents popup can show. */
export type AgentId = "claude" | "codex";

export interface AgentLogin {
    token: string;
    account: string;
    plan: string;
    /** Epoch milliseconds; 0 when the sign-in file does not say. */
    expiresAt: number;
}

export interface AgentLimit {
    label: string;
    /** Share used, 0-100. */
    percent: number;
    /** Epoch milliseconds; 0 when the window has not started. */
    resetsAt: number;
}

/** What is known about one agent: its sign-in, last limits, and why they may be old. */
export interface AgentUsage {
    id: AgentId;
    login: AgentLogin | null;
    plan: string;
    limits: AgentLimit[];
    problem: string;
}

export interface AgentRow {
    name: string;
    plan: string;
    note: string;
    limits: { label: string; percent: number; left: string }[];
}

const agentNames: Record<AgentId, string> = { claude: "Claude", codex: "Codex" };

/** Percentage from which a limit is shown as nearly used up. */
export const agentLimitHigh = 90;

function titleCase(text: unknown): string {
    const words = typeof text === "string" ? text.replace(/_/g, " ") : "";
    return words.charAt(0).toUpperCase() + words.slice(1);
}

export function agentUsage(id: AgentId): AgentUsage {
    return { id, login: null, plan: "", limits: [], problem: "" };
}

/** The subscription sign-in an agent's CLI saved, or null: none, unreadable, or an API key. */
export function agentLogin(id: AgentId, text: string): AgentLogin | null {
    try {
        const file = JSON.parse(text);
        if (id === "claude") {
            const login = file.claudeAiOauth;
            if (!login?.accessToken) return null;
            return {
                token: login.accessToken,
                account: login.accountUuid ?? "",
                plan: titleCase(login.subscriptionType),
                expiresAt: login.expiresAt ?? 0,
            };
        }
        const tokens = file.tokens;
        if (!tokens?.access_token) return null;
        return { token: tokens.access_token, account: tokens.account_id ?? "", plan: "", expiresAt: 0 };
    } catch {
        return null;
    }
}

/** The Claude sign-in pi keeps in its own auth.json, or null. It names neither account nor plan. */
export function piClaudeLogin(text: string): AgentLogin | null {
    try {
        const login = JSON.parse(text).anthropic;
        if (login?.type !== "oauth" || !login.access) return null;
        return { token: login.access, account: "", plan: "", expiresAt: login.expires ?? 0 };
    } catch {
        return null;
    }
}

/** The CLI's own sign-in while it is valid, else a valid fallback. */
export function agentUsableLogin(own: AgentLogin | null, fallback: AgentLogin | null, now: number): AgentLogin | null {
    if (own && !agentLapsed(own, now)) return own;
    if (fallback && !agentLapsed(fallback, now)) return fallback;
    return own ?? fallback;
}

/** Takes over a sign-in read from disk; limits known to be another account's are dropped. */
export function agentSignIn(usage: AgentUsage, login: AgentLogin | null): AgentUsage {
    if (!login) return agentUsage(usage.id);
    const before = usage.login;
    if (before && (before.account === login.account || !before.account || !login.account)) {
        return { ...usage, login, plan: login.plan || usage.plan };
    }
    return { id: usage.id, login, plan: login.plan, limits: [], problem: "Checking limits…" };
}

export function agentLapsed(login: AgentLogin, now: number): boolean {
    return login.expiresAt > 0 && login.expiresAt <= now;
}

/** The usage request each agent's own CLI makes. */
export function agentRequest(id: AgentId, login: AgentLogin): { url: string; headers: Record<string, string> } {
    const headers: Record<string, string> = { Authorization: `Bearer ${login.token}`, Accept: "application/json" };
    if (id === "claude") {
        headers["anthropic-beta"] = "oauth-2025-04-20";
        return { url: "https://api.anthropic.com/api/oauth/usage", headers };
    }
    headers["ChatGPT-Account-Id"] = login.account;
    return { url: "https://chatgpt.com/backend-api/wham/usage", headers };
}

function agentLimit(label: string, percent: unknown, resetsAt: number): AgentLimit[] {
    if (typeof percent !== "number") return [];
    return [{ label, percent: Math.round(Math.max(0, Math.min(100, percent))), resetsAt: resetsAt || 0 }];
}

// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function claudeLimits(body: any): AgentLimit[] {
    const limits = [
        ...agentLimit("Session", body.five_hour?.utilization, Date.parse(body.five_hour?.resets_at)),
        ...agentLimit("Weekly", body.seven_day?.utilization, Date.parse(body.seven_day?.resets_at)),
    ];
    // Allowances of a single model appear only in this list.
    for (const entry of body.limits ?? []) {
        const model = entry.scope?.model?.display_name;
        if (model) limits.push(...agentLimit(model, entry.percent, Date.parse(entry.resets_at)));
    }
    return limits;
}

// biome-ignore lint/suspicious/noExplicitAny: undocumented service answers, read defensively
function codexLimits(body: any): AgentLimit[] {
    const day = 24 * 60 * 60;
    const limits: AgentLimit[] = [];
    for (const window of [body.rate_limit?.primary_window, body.rate_limit?.secondary_window]) {
        if (!window) continue;
        const seconds = window.limit_window_seconds;
        const label = seconds < day ? "Session" : seconds < 28 * day ? "Weekly" : "Monthly";
        limits.push(...agentLimit(label, window.used_percent, window.reset_at * 1000));
    }
    return limits;
}

/** Applies an answer to a usage request; status 0 means none came. A failure keeps the last limits. */
export function agentAnswer(usage: AgentUsage, status: number, text: string): AgentUsage {
    const name = agentNames[usage.id];
    const failed = (problem: string): AgentUsage => ({ ...usage, problem });
    if (status === 0) return failed("No answer; retrying");
    if (status === 401 || status === 403) return failed(`Sign-in rejected; start ${name} to sign in`);
    if (status === 429) return failed("Asked too often; retrying later");
    if (status !== 200) return failed(`Usage check failed (${status})`);
    try {
        const body = JSON.parse(text);
        const limits = usage.id === "claude" ? claudeLimits(body) : codexLimits(body);
        const plan = titleCase(body.plan_type) || usage.plan;
        return { ...usage, plan, limits, problem: limits.length ? "" : "No limits reported" };
    } catch {
        return failed("Usage check failed");
    }
}

/** Time until a reset: the two largest units, rounded up to a minute. */
export function timeLeft(milliseconds: number): string {
    const minutes = Math.ceil(milliseconds / 60000);
    const hours = Math.floor(minutes / 60);
    if (hours >= 24) return `${Math.floor(hours / 24)}d ${hours % 24}h`;
    return hours ? `${hours}h ${minutes % 60}m` : `${minutes}m`;
}

/** Signed-in agents for display. A window past its reset is dropped: its share is no longer known. */
export function agentRows(usages: AgentUsage[], now: number): AgentRow[] {
    const rows: AgentRow[] = [];
    for (const { id, login, plan, limits, problem } of usages) {
        if (!login) continue;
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

export function agentsNearLimit(rows: AgentRow[]): boolean {
    return rows.some((row) => row.limits.some((limit) => limit.percent >= agentLimitHigh));
}

export function agentsTooltip(rows: AgentRow[]): string {
    if (!rows.length) return "No signed-in agents";
    return rows
        .map((row) => {
            const limits = row.limits.map((limit) => `${limit.label} ${limit.percent}%`).join(", ");
            return `${row.name}: ${limits || row.note}`;
        })
        .join("\n");
}
