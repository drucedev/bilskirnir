import assert from "node:assert/strict";
import { test } from "node:test";
import * as launchHistory from "#logic/features/launcher/LaunchHistory";

test("launch counts round-trip as id|count lines", () => {
    const counts = launchHistory.countLaunch(launchHistory.countLaunch({ zed: 1 }, "steam"), "zed");
    assert.deepEqual(counts, { zed: 2, steam: 1 });
    assert.equal(launchHistory.formatLaunchCounts(counts), "steam|1\nzed|2\n");
    assert.deepEqual(launchHistory.parseLaunchCounts(launchHistory.formatLaunchCounts(counts)), counts);
});
