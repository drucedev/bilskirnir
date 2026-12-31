import QtQuick
import Quickshell
import Quickshell.Io
import "../../../generated/features/agents/Agents.mjs" as AgentsLogic

// Subscription limits of the coding agents signed in on this machine, shared
// by every bar. Reads the sign-ins the CLIs save and asks each service for the
// limits; it never renews or writes a sign-in, which would sign the CLI out.
Scope {
  id: root

  // Sends a request and calls done(status, body); a test replaces it.
  property var fetch: (request, done) => {
    const http = new XMLHttpRequest();
    http.onreadystatechange = () => {
      if (http.readyState === XMLHttpRequest.DONE)
        done(http.status, http.responseText);
    };
    http.open("GET", request.url);
    for (const name in request.headers)
      http.setRequestHeader(name, request.headers[name]);
    http.send();
  }
  property string home: Quickshell.env("HOME")
  readonly property var rows: AgentsLogic.agentRows([claude.usage, codex.usage], clock.date.getTime())

  // Asks again for limits older than maxAge milliseconds.
  function refresh(maxAge: real): void {
    claude.refresh(maxAge);
    codex.refresh(maxAge);
  }

  SystemClock {
    id: clock

    precision: SystemClock.Minutes

    onDateChanged: root.refresh(15 * 60 * 1000)
  }
  // pi's own Claude sign-in stands in while Claude Code's is missing or lapsed.
  FileView {
    id: pi

    blockAllReads: true
    path: root.home + "/.pi/agent/auth.json"
    printErrors: false
    watchChanges: true

    onFileChanged: reload()
    onLoadFailed: claude.settle()
    onLoaded: claude.settle()
  }
  Agent {
    id: claude

    agent: "claude"
    fallback: pi
    fetch: root.fetch
    path: root.home + "/.claude/.credentials.json"
  }
  Agent {
    id: codex

    agent: "codex"
    fetch: root.fetch
    path: root.home + "/.codex/auth.json"
  }

  component Agent: FileView {
    required property string agent
    property double askedAt: 0
    property FileView fallback: null
    required property var fetch
    property var usage: AgentsLogic.agentUsage(agent)

    function ask(): void {
      const login = usage.login;
      askedAt = Date.now();
      fetch(AgentsLogic.agentRequest(agent, login), (status, body) => {
        // An answer for a replaced sign-in may be another account's.
        if (!usage.login || usage.login.token !== login.token)
          return;
        usage = AgentsLogic.agentAnswer(usage, status, body);
        // Offline: try again at the next minute.
        if (status === 0)
          askedAt = 0;
      });
    }
    // Rereads the sign-in first, which the CLI may have renewed or removed.
    function refresh(maxAge: real): void {
      if (Date.now() - askedAt < maxAge && !(usage.login && AgentsLogic.agentLapsed(usage.login, Date.now())))
        return;
      if (fallback)
        fallback.reload();
      reload();
    }
    // Adopts the sign-in on disk and asks for its limits when due.
    function settle(): void {
      const own = AgentsLogic.agentLogin(agent, text());
      const spare = fallback ? AgentsLogic.piClaudeLogin(fallback.text()) : null;
      const login = AgentsLogic.agentUsableLogin(own, spare, Date.now());
      const token = usage.login ? usage.login.token : "";
      usage = AgentsLogic.agentSignIn(usage, login);
      if (!login)
        askedAt = 0;
      if (!login || AgentsLogic.agentLapsed(login, Date.now()))
        return;
      // The services refuse frequent checks, so a rewritten file alone is no reason to ask.
      if (login.token !== token || Date.now() - askedAt >= 3 * 60 * 1000)
        ask();
    }

    blockAllReads: true
    printErrors: false
    watchChanges: true

    onFileChanged: reload()
    onLoadFailed: settle()
    onLoaded: settle()
  }
}
