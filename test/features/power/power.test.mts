import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as power from "#logic/features/power/Power";

test("power menu runs lock and log out at once and confirms restart and power off", () =>
    componentTest(import.meta.dirname, "power.qml", {
        NIRI_SOCKET: "/nonexistent",
        LOGOUT: "niri msg action quit --skip-confirmation",
    }));
test("power menu logs out of Hyprland in a Hyprland session", () =>
    componentTest(import.meta.dirname, "power.qml", {
        HYPRLAND_INSTANCE_SIGNATURE: "test",
        LOGOUT: "hyprctl dispatch hl.dsp.exit()",
    }));

test("power actions confirm destructive commands and offer firmware setup on Alt", () => {
    const reboot = power.powerAction(3, false);
    const firmware = power.powerAction(3, true);
    assert.deepEqual(reboot?.command, ["systemctl", "reboot"]);
    assert.deepEqual(firmware?.command, ["systemctl", "reboot", "--firmware-setup"]);
    assert.equal(power.powerAction(0, true)?.id, "lock");
    assert.equal(power.powerAction(9, false), undefined);

    const lock = power.powerAction(0, false);
    assert.ok(lock && reboot && firmware);
    assert.deepEqual(power.powerStep("", lock), { run: true, armed: "" });
    assert.deepEqual(power.powerStep("", reboot), { run: false, armed: "reboot" });
    assert.deepEqual(power.powerStep("reboot", reboot), { run: true, armed: "" });
    assert.deepEqual(power.powerStep("reboot", firmware), { run: false, armed: "firmware" });
    assert.equal(power.powerLabel(reboot, "reboot"), "Restart? Press again");
    assert.equal(power.powerLabel(reboot, ""), "Restart");

    assert.deepEqual(
        ["l", "S", "o", "r", "p", "x", ""].map((key) => power.powerKeyIndex(key)),
        [0, 1, 2, 3, 4, -1, -1],
    );
    assert.equal(new Set(power.powerActions.map((action) => action.key)).size, power.powerActions.length);
});
