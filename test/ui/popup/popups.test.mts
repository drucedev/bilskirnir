import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as compositor from "#logic/compositor/Compositor";
import * as popup from "#logic/ui/popup/Popup";

test("popup cards open on their output, take focus, and stay on screen", () =>
    componentTest(import.meta.dirname, "popups.qml"));

test("popups follow the focused output when it has a bar", () => {
    assert.equal(
        compositor.focusedOutput([
            { id: 1, idx: 1, name: null, output: "DP-5", is_focused: false },
            { id: 2, idx: 1, name: null, output: "HDMI-A-5", is_focused: true },
        ]),
        "HDMI-A-5",
    );
    assert.equal(compositor.focusedOutput([]), "");
    assert.equal(popup.popupOutput("HDMI-A-5", ["DP-5", "HDMI-A-5"]), "HDMI-A-5");
    assert.equal(popup.popupOutput("HDMI-A-5", ["DP-5"]), "DP-5");
    assert.equal(popup.popupOutput("", ["DP-5"]), "DP-5");
    assert.equal(popup.popupOutput("DP-5", []), "");
});

test("popups centre under their button and stay on screen", () => {
    assert.equal(popup.popupX(500, 200, 1000, 8), 400);
    assert.equal(popup.popupX(990, 200, 1000, 8), 792);
    assert.equal(popup.popupX(10, 200, 1000, 8), 8);
});
