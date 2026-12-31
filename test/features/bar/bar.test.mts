import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as clock from "#logic/features/bar/Clock";

test("clock, audio, and tray components handle click and scroll signals under a German locale", () =>
    componentTest(import.meta.dirname, "components.qml", {
        LC_ALL: "de_DE.UTF-8",
        LANG: "de_DE.UTF-8",
        LANGUAGE: "de_DE",
    }));

test("ISO week handles year boundaries", () => {
    for (const [year, month, day, week] of [
        [2021, 0, 1, 53],
        [2021, 0, 4, 1],
        [2024, 11, 30, 1],
    ]) {
        assert.equal(clock.isoWeek(new Date(year, month, day, 12)), week);
    }
});
