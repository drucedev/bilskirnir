# Agents

The popup lists coding agents signed in to a subscription on this machine, Claude Code
(`~/.claude/.credentials.json`) and Codex (`~/.codex/auth.json`). Hover shows the
share of each limit used; the icon is red once one reaches 90%. Left-click toggles
the agents popup (mauve while open): each agent's plan and, per limit, a meter, the
share used, and the time until it resets. API-key sign-ins have no limits and are
not listed. Limits come from the usage endpoints the CLIs themselves use, which are
undocumented, every 15 minutes and on opening the popup when older than three.
While Claude Code's sign-in is missing or lapsed, pi's Claude sign-in
(`~/.pi/agent/auth.json`) stands in; the two are assumed to be the same account.
The bar only reads the sign-ins: once none is valid it keeps the last limits with a
note until a CLI runs and renews its own. `ipc call popup toggle agents` opens it centred.
