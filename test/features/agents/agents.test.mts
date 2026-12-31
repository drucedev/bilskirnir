import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as agents from "#logic/features/agents/Agents";

const limit = (percent: number, resetsAt: number): agents.AgentLimit => ({ label: "Weekly", percent, resetsAt });

test("agents popup follows sign-ins and asks for limits sparingly", async () => {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), "quickshell-agents-test-"));
    fs.mkdirSync(path.join(home, ".claude"));
    fs.mkdirSync(path.join(home, ".pi/agent"), { recursive: true });
    try {
        await componentTest(import.meta.dirname, "agents.qml", { TEST_HOME: home });
    } finally {
        fs.rmSync(home, { recursive: true, force: true });
    }
});

test("agent sign-ins come from subscriptions, not API keys", () => {
    const claude = { accessToken: "t", accountUuid: "a", subscriptionType: "pro", expiresAt: 5 };
    assert.deepEqual(agents.agentLogin("claude", JSON.stringify({ claudeAiOauth: claude })), {
        token: "t",
        account: "a",
        plan: "Pro",
        expiresAt: 5,
    });
    assert.equal(agents.agentLogin("codex", '{"OPENAI_API_KEY": "k", "tokens": null}'), null);
    assert.equal(agents.agentLogin("claude", "{"), null);
    assert.equal(agents.piClaudeLogin('{"anthropic": {"type": "api_key", "key": "k"}}'), null);
});

test("agent limits read each service's answer", () => {
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const answer = (id: agents.AgentId, body: unknown) =>
        agents.agentAnswer(agents.agentSignIn(agents.agentUsage(id), login), 200, JSON.stringify(body));
    const reset = "2026-12-28T20:00:00+00:00";
    const claude = answer("claude", {
        five_hour: { utilization: 0, resets_at: null },
        seven_day: { utilization: 7.4, resets_at: reset },
        limits: [
            { kind: "weekly_all", percent: 7, resets_at: reset, scope: null },
            { kind: "weekly_scoped", percent: 91, resets_at: reset, scope: { model: { display_name: "Opus" } } },
        ],
    });
    assert.deepEqual(claude.limits, [
        { label: "Session", percent: 0, resetsAt: 0 },
        { label: "Weekly", percent: 7, resetsAt: Date.parse(reset) },
        { label: "Opus", percent: 91, resetsAt: Date.parse(reset) },
    ]);
    const codex = answer("codex", {
        plan_type: "plus",
        rate_limit: {
            primary_window: { used_percent: 6, limit_window_seconds: 18000, reset_at: 1000 },
            secondary_window: { used_percent: 1, limit_window_seconds: 604800, reset_at: 2000 },
        },
    });
    assert.equal(codex.plan, "Plus");
    assert.deepEqual(codex.limits, [
        { label: "Session", percent: 6, resetsAt: 1000000 },
        { label: "Weekly", percent: 1, resetsAt: 2000000 },
    ]);
});

test("a failed check keeps an account's limits; another account's are dropped", () => {
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const known = { ...agents.agentSignIn(agents.agentUsage("claude"), login), limits: [limit(50, 0)] };
    for (const [status, body] of [
        [0, ""],
        [401, ""],
        [429, ""],
        [500, ""],
        [200, "<html>"],
    ] as const) {
        const failed = agents.agentAnswer(known, status, body);
        assert.deepEqual(failed.limits, known.limits);
        assert.notEqual(failed.problem, "");
    }
    assert.deepEqual(agents.agentSignIn(known, { ...login, token: "renewed" }).limits, known.limits);
    assert.deepEqual(agents.agentSignIn(known, { ...login, account: "b" }).limits, []);
});

test("agent rows show time left, drop reset windows, and warn near a limit", () => {
    const minute = 60000;
    const login = { token: "t", account: "a", plan: "Pro", expiresAt: 0 };
    const rows = (...limits: agents.AgentLimit[]) =>
        agents.agentRows([{ ...agents.agentUsage("claude"), login, limits }, agents.agentUsage("codex")], minute);
    const shown = rows(limit(10, minute), limit(20, 43 * minute), limit(30, 186 * minute), limit(89, 3061 * minute));
    assert.equal(shown.length, 1);
    assert.deepEqual(
        shown[0].limits.map(({ percent, left }) => [percent, left]),
        [
            [20, "42m"],
            [30, "3h 5m"],
            [89, "2d 3h"],
        ],
    );
    assert.equal(agents.agentsNearLimit(shown), false);
    assert.equal(agents.agentsNearLimit(rows(limit(90, 0))), true);
});
