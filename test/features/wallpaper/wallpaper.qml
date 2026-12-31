//@ pragma UseQApplication
pragma ComponentBehavior: Bound
import QtQuick
import Quickshell
import Quickshell.Io
// The test runner copies this fixture beside the production modules.
import "src/features/wallpaper"
import "src/ui/popup"

ShellRoot {
  id: shell

  readonly property string directory: Quickshell.shellPath("walls")
  property var executed: []
  property int saved: 0
  // Ticks waited after reopening, long enough for find and awww to answer.
  property int settle: 0
  property int step: 0

  function listed(): bool {
    if (!menu.loaded || menu.shown.length === 0)
      return false;
    if (menu.files.join(",") !== "a.png,b.JPG,sub/c d.webp")
      throw new Error("images are listed recursively and sorted: " + menu.files);
    if (menu.current !== 1 || !menu.isShown("b.JPG") || menu.isShown("a.png"))
      throw new Error("the shown wallpaper is marked and selected: " + menu.current);
    menu.step(1, 0);
    menu.step(1, 0);
    if (menu.current !== 0)
      throw new Error("sideways steps wrap");
    menu.step(0, 1);
    menu.step(0, 1);
    if (menu.current !== 0)
      throw new Error("a missing row below keeps the selection");
    menu.step(-1, 0);
    menu.step(0, -1);
    if (menu.current !== 2)
      throw new Error("a missing row above keeps the selection: " + menu.current);
    menu.apply(2);
    if (Popups.name !== "" || shell.executed.length !== 1 || shell.executed[0].join("|") !== "awww|img|" + shell.directory + "/sub/c d.webp")
      throw new Error("applying closes and runs awww: " + shell.executed);
    menu.apply(7);
    if (shell.executed.length !== 1)
      throw new Error("a missing index does nothing");

    // Moving away before results arrive keeps the selection.
    Popups.toggle("TEST-1", "wallpaper", true);
    menu.step(1, 0);
    return true;
  }
  function reopened(): bool {
    if (++settle < 10)
      return false;
    if (menu.current !== 0)
      throw new Error("late results keep a moved selection: " + menu.current);
    Popups.close();
    console.log("PASS: wallpaper menu");
    Qt.quit();
    return true;
  }
  function start(): bool {
    for (const name of ["a.png", "b.JPG", "notes.txt", "sub/c d.webp"])
      writer.createObject(shell, {
        name: name
      });
    return true;
  }
  function written(): bool {
    if (saved < 4)
      return false;
    if (!Popups.names.includes("wallpaper") || Popups.outputsFor("wallpaper").join(",") !== "TEST-1")
      throw new Error("the menu declares its name and output");
    Popups.toggle("TEST-1", "wallpaper", true);
    if (!menu.visible || !menu.activeFocus)
      throw new Error("the menu opens focused");
    return true;
  }

  Component.onCompleted: poll.start()

  // Runs each step until it reports done; files and processes are asynchronous.
  Timer {
    id: poll

    property int tries: 0

    interval: 50
    repeat: true

    onTriggered: {
      try {
        if ([shell.start, shell.written, shell.listed, shell.reopened][shell.step]()) {
          shell.step++;
          tries = 0;
        } else if (++tries > 60) {
          throw new Error("timed out in step " + shell.step);
        }
      } catch (error) {
        stop();
        console.error(error);
        Qt.exit(1);
      }
    }
  }
  Component {
    id: writer

    FileView {
      required property string name

      path: shell.directory + "/" + name
      printErrors: false

      Component.onCompleted: setText("x")
      onSaved: shell.saved++
    }
  }
  FloatingWindow {
    implicitHeight: 700
    implicitWidth: 1000

    Item {
      anchors.fill: parent

      WallpaperPicker {
        id: menu

        directory: shell.directory
        execute: command => shell.executed = shell.executed.concat([command])
        output: "TEST-1"
        queryCommand: ["echo", ": TEST-1: 1x1, scale: 1, currently displaying: image: " + shell.directory + "/b.JPG"]
      }
    }
  }
}
