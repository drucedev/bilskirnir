pragma Singleton
import QtQuick

// Which popup is open, and on which output. At most one is open at a time.
QtObject {
  id: root

  property string name: ""
  // Popup names declared by BarPopup instances; IPC rejects anything else.
  property list<string> names: []
  property string output: ""

  function close(): void {
    name = "";
    output = "";
  }
  function declare(popup: string): void {
    if (!names.includes(popup))
      names.push(popup);
  }
  function isOpen(screenName: string, popup: string): bool {
    return name === popup && output === screenName;
  }
  // The same popup on the same output closes; anything else switches to it.
  function toggle(screenName: string, popup: string): void {
    if (isOpen(screenName, popup)) {
      close();
    } else {
      name = popup;
      output = screenName;
    }
  }
}
