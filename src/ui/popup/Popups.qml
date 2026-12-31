pragma Singleton
import QtQuick

// Which popup is open, and on which output. At most one is open at a time.
QtObject {
  id: root

  // Centred on the output, like a launcher, instead of under its bar button.
  property bool centered: false
  property string name: ""
  // Popup names declared by PopupCard instances; IPC rejects anything else.
  property list<string> names: []
  property string output: ""
  // The outputs whose popup layer holds each popup, by name.
  property var outputsByName: ({})

  function close(): void {
    centered = false;
    name = "";
    output = "";
  }
  function declare(popup: string, screenName: string): void {
    if (!names.includes(popup))
      names.push(popup);
    const outputs = outputsFor(popup);
    if (outputs.includes(screenName))
      return;
    const next = Object.assign({}, outputsByName);
    next[popup] = outputs.concat([screenName]);
    outputsByName = next;
  }
  function isOpen(screenName: string, popup: string): bool {
    return name === popup && output === screenName;
  }
  function outputsFor(popup: string): var {
    return outputsByName[popup] || [];
  }
  // The same popup on the same output closes; anything else switches to it.
  // Key bindings open popups centred; bar buttons open them under the button.
  function toggle(screenName: string, popup: string, center: bool): void {
    if (isOpen(screenName, popup)) {
      close();
    } else {
      centered = center;
      name = popup;
      output = screenName;
    }
  }
}
