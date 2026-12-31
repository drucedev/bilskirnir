//@ pragma UseQApplication
import QtQuick
import Quickshell
import Quickshell.Io
// The test runner copies this fixture beside the production modules.
import "bar" as Bar

ShellRoot {
  id: shell

  // DesktopEntry stand-ins; QML objects cannot declare an `id` property.
  readonly property var apps: [app("steam", "Steam", "", ["steam"], false), app("brave-browser", "Brave Web Browser", "Web Browser", ["brave"], false), app("btop", "btop++", "System Monitor", ["btop"], true), app("broken", "Broken", "", [], false), app("hidden", "Hidden", "", ["hidden"], false, true)]
  property bool countsSaved: false
  property var executed: []
  property int step: 0

  function app(id: string, name: string, genericName: string, command: var, terminal: bool, noDisplay: bool): var {
    return {
      id: id,
      name: name,
      genericName: genericName,
      icon: id,
      keywords: [],
      noDisplay: !!noDisplay,
      command: command,
      workingDirectory: "",
      runInTerminal: terminal
    };
  }
  function fail(error: var): void {
    console.error(error);
    Qt.exit(1);
  }
  function ids(): string {
    return launcher.results.map(row => row.id).join(",");
  }
  function input(): var {
    const find = item => {
      if (item instanceof TextInput)
        return item;
      for (const child of item.children) {
        const found = find(child);
        if (found)
          return found;
      }
      return null;
    };
    return find(launcher);
  }
  function launched(): bool {
    reader.reload();
    if (reader.text() !== "brave-browser|1\nbtop|1\nsteam|5\n")
      return false;
    Bar.Popups.toggle("TEST-1", "launcher", true);
    if (input().text !== "" || launcher.current !== 0)
      throw new Error("reopening clears the search");
    Bar.Popups.close();
    console.log("PASS: launcher");
    Qt.quit();
    return true;
  }
  function loaded(): bool {
    if (launcher.counts.steam !== 5)
      return false;
    Bar.Popups.toggle("TEST-1", "launcher", true);
    if (!launcher.visible || !input().activeFocus)
      throw new Error("the launcher opens with the search focused");
    if (Math.abs(launcher.x + launcher.width / 2 - 500) > 1)
      throw new Error("a card without an anchor centres: " + launcher.x);
    if (ids() !== "steam,brave-browser,broken,btop")
      throw new Error("empty search lists launched apps first: " + ids());
    launcher.move(-1);
    if (launcher.current !== 3)
      throw new Error("selection wraps");
    input().text = "web";
    if (ids() !== "brave-browser" || launcher.current !== 0)
      throw new Error("typing filters and resets the selection: " + ids());
    launcher.launch(0);
    if (Bar.Popups.name !== "" || shell.executed[0].join(" ") !== Quickshell.env("LAUNCHED"))
      throw new Error("launching closes and spawns through the compositor: " + shell.executed);
    if (launcher.counts["brave-browser"] !== 1)
      throw new Error("launching counts");

    Bar.Popups.toggle("TEST-1", "launcher", true);
    input().text = "broken";
    launcher.launch(0);
    input().text = "zzz";
    launcher.launch(0);
    if (shell.executed.length !== 1 || !launcher.visible || launcher.results.length !== 0)
      throw new Error("entries without a command and empty results do nothing");
    input().text = "monitor";
    launcher.launch(0);
    if (!/ghostty'? '?-e'? '?btop/.test(shell.executed[1].join(" ")))
      throw new Error("terminal apps run in Ghostty: " + shell.executed[1]);

    Bar.Popups.toggle("TEST-1", "launcher", true);
    launcher.apps = shell.apps.concat([app("sum", "2-6", "", ["sum"], false)]);
    input().text = "2-6";
    if (launcher.results.map(row => row.name).join(",") !== "= -4,2-6")
      throw new Error("a calculation comes before matching apps: " + JSON.stringify(launcher.results));
    launcher.launch(0);
    if (Bar.Popups.name !== "" || shell.executed[2].join(" ") !== "wl-copy -- -4")
      throw new Error("activating a calculation copies its result and closes: " + shell.executed[2]);
    return true;
  }
  function start(): bool {
    if (!Bar.Popups.names.includes("launcher") || Bar.Popups.outputsFor("launcher").join(",") !== "TEST-1")
      throw new Error("the launcher declares its name and output");
    writer.setText("steam|5\n");
    return true;
  }
  function written(): bool {
    if (!countsSaved)
      return false;
    launcher.countsPath = Quickshell.shellPath("launches");
    return true;
  }

  Component.onCompleted: poll.start()

  // Runs each step until it reports done; the files load asynchronously.
  Timer {
    id: poll

    property int tries: 0

    interval: 50
    repeat: true

    onTriggered: {
      try {
        if ([shell.start, shell.written, shell.loaded, shell.launched][shell.step]()) {
          shell.step++;
          tries = 0;
        } else if (++tries > 60) {
          throw new Error("timed out in step " + shell.step);
        }
      } catch (error) {
        stop();
        shell.fail(error);
      }
    }
  }
  FileView {
    id: writer

    path: Quickshell.shellPath("launches")
    printErrors: false

    onSaved: shell.countsSaved = true
  }
  FileView {
    id: reader

    blockLoading: true
    path: Quickshell.shellPath("launches")
    printErrors: false
  }
  FloatingWindow {
    implicitHeight: 480
    implicitWidth: 1000

    Item {
      anchors.fill: parent

      Bar.Launcher {
        id: launcher

        apps: shell.apps
        countsPath: ""
        execute: command => shell.executed = shell.executed.concat([command])
        output: "TEST-1"
      }
    }
  }
}
