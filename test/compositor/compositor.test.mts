import assert from "node:assert/strict";
import { test } from "node:test";
import * as compositor from "#logic/compositor/Compositor";

test("the session's environment picks the compositor", () => {
    assert.equal(compositor.compositor("/run/niri.sock", null), "niri");
    assert.equal(compositor.compositor(null, "abc_1"), "hyprland");
    assert.equal(compositor.compositor("", "abc_1"), "hyprland");
    assert.equal(compositor.compositor("/run/niri.sock", "abc_1"), "niri");
    // Neither: the Niri adapter warns that workspace controls are unavailable.
    assert.equal(compositor.compositor(null, null), "niri");
});
