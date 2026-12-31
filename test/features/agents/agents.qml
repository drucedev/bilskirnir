//@ pragma UseQApplication
import QtQuick
import Quickshell
import Quickshell.Io
// The test runner copies this fixture beside the production modules.
import "src/features/agents"

ShellRoot {
  id: shell

  property var requests: []
  property int step: 0

  function check(condition: bool, message: string): void {
    if (!condition)
      throw new Error(message + ": " + JSON.stringify(usage.rows) + " after " + requests.length + " requests");
  }
  function claude(token: string, expiresAt: real): string {
    return JSON.stringify({
      claudeAiOauth: {
        accessToken: token,
        accountUuid: "me",
        subscriptionType: "pro",
        expiresAt: expiresAt
      }
    });
  }
  // Each step runs once the sign-in file written by the one before was read.
  function next(): void {
    const later = Date.now() + 3600000;
    if (step === 0) {
      check(usage.rows.length === 0 && requests.length === 0, "no sign-in, no agent");
      signIn.setText(claude("old", later));
    } else if (step === 1) {
      check(requests.length === 1 && requests[0].request.headers.Authorization === "Bearer old", "a new sign-in is asked for limits");
      signIn.setText(claude("new", later));
    } else if (step === 2) {
      check(requests.length === 2, "a renewed sign-in is asked again");
      requests[0].done(200, JSON.stringify({
        five_hour: {
          utilization: 95
        }
      }));
      check(usage.rows[0].limits.length === 0, "an answer for the replaced sign-in is ignored");
      requests[1].done(200, JSON.stringify({
        five_hour: {
          utilization: 14
        }
      }));
      check(usage.rows[0].limits[0].percent === 14, "the answer is shown");
      button.clicked(Qt.LeftButton);
      check(menu.visible && menu.activeFocus, "the button opens the popup");
      usage.refresh(0);
    } else if (step === 3) {
      check(requests.length === 2, "recent limits are not asked for again");
      signIn.setText(claude("lapsed", 1));
    } else if (step === 4) {
      check(requests.length === 2, "a lapsed sign-in is not sent");
      check(usage.rows[0].limits.length === 1 && usage.rows[0].note !== "", "a lapsed sign-in keeps the last limits, with a note");
      piSignIn.setText(JSON.stringify({
        anthropic: {
          type: "oauth",
          access: "pi",
          expires: later
        }
      }));
    } else if (step === 5) {
      check(requests.length === 3 && requests[2].request.headers.Authorization === "Bearer pi", "pi's sign-in stands in for a lapsed one");
      check(usage.rows[0].limits.length === 1 && usage.rows[0].plan === "Pro", "the last limits and plan stay meanwhile");
      signIn.setText(claude("back", later));
    } else {
      check(requests.length === 4 && requests[3].request.headers.Authorization === "Bearer back", "Claude Code's own sign-in is preferred");
      console.log("PASS: agents");
      Qt.quit();
    }
    step++;
  }

  FileView {
    id: signIn

    path: usage.home + "/.claude/.credentials.json"
    printErrors: false
  }
  FileView {
    id: piSignIn

    path: usage.home + "/.pi/agent/auth.json"
    printErrors: false
  }
  Timer {
    interval: 300
    repeat: true
    running: true

    onTriggered: {
      try {
        shell.next();
      } catch (error) {
        console.error(error);
        Qt.exit(1);
      }
    }
  }
  AgentUsage {
    id: usage

    fetch: (request, done) => shell.requests = shell.requests.concat([
        {
          request: request,
          done: done
        }
      ])
    home: Quickshell.env("TEST_HOME")
  }
  FloatingWindow {
    implicitHeight: 400
    implicitWidth: 640

    AgentsButton {
      id: button

      output: "TEST-1"
      service: usage
      x: 580
    }
    AgentsPopup {
      id: menu

      anchorItem: button
      output: "TEST-1"
      service: usage
    }
  }
}
