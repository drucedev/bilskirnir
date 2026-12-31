import assert from "node:assert/strict";
import { test } from "node:test";
import * as outputs from "#logic/shell/Outputs";

test("local config selects bar outputs; no config means every output", () => {
    assert.equal(outputs.configuredOutputs(""), null);
    assert.equal(outputs.configuredOutputs("{}"), null);
    assert.deepEqual(outputs.configuredOutputs('{"outputs": ["DP-5", "HDMI-A-5"]}'), ["DP-5", "HDMI-A-5"]);
    assert.throws(() => outputs.configuredOutputs('{"outputs": "DP-5"}'), /outputs/);
    assert.throws(() => outputs.configuredOutputs('{"outputs": [5]}'), /outputs/);
    assert.throws(() => outputs.configuredOutputs("{"));
    for (const notObject of ["[]", "42", '"DP-5"', "null"])
        assert.throws(() => outputs.configuredOutputs(notObject), /object/);
    assert.equal(outputs.showsBar("HDMI-A-5", null), true);
    assert.equal(outputs.showsBar("HDMI-A-5", ["DP-5"]), false);
    assert.equal(outputs.showsBar("DP-5", ["DP-5"]), true);
});
