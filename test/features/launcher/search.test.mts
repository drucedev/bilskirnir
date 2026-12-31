import assert from "node:assert/strict";
import { test } from "node:test";
import * as search from "#logic/features/launcher/Search";
import * as launchHistory from "#logic/features/launcher/LaunchHistory";

test("fuzzy scores favour prefixes, word starts, and runs", () => {
    assert.equal(search.fuzzyScore("xyz", "Steam"), 0);
    assert.equal(search.fuzzyScore("", "Steam"), 1);
    assert.ok(search.fuzzyScore("st", "Steam") > search.fuzzyScore("st", "System Monitor"));
    assert.ok(search.fuzzyScore("mon", "System Monitor") > search.fuzzyScore("mon", "Lemonade"));
    assert.ok(search.fuzzyScore("vs", "VintageStory") > search.fuzzyScore("vs", "Envious"));
    assert.ok(search.fuzzyScore("ztx", "zzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzzt x") >= 1);
});

test("launcher results rank by match, then launches, then name", () => {
    const app = (id: string, name: string, extra: Partial<search.AppEntry> = {}): search.AppEntry => ({
        id,
        name,
        genericName: "",
        icon: id,
        keywords: [],
        noDisplay: false,
        ...extra,
    });
    const entries = [
        app("btop", "btop++", { genericName: "System Monitor" }),
        app("brave-browser", "Brave Web Browser", { genericName: "Web Browser" }),
        null,
        app("hidden", "Hidden", { noDisplay: true }),
        app("org.gnome.Nautilus", "Files", { keywords: ["folder", "explore"] }),
        app("x", "X", { keywords: ["twitter"] }),
    ];
    const counts = launchHistory.parseLaunchCounts("brave-browser.desktop|29\nbtop.desktop|9\nbad line\nx|3\n");
    assert.deepEqual(counts, { "brave-browser": 29, btop: 9, x: 3 });
    const ids = (query: string) => search.launcherResults(entries, query, counts).map((row) => row.id);
    assert.deepEqual(ids(""), ["brave-browser", "btop", "x", "org.gnome.Nautilus"]);
    assert.deepEqual(ids("b"), ["brave-browser", "btop"]);
    assert.deepEqual(ids("  web   brow "), ["brave-browser"]);
    assert.deepEqual(ids("monitor"), ["btop"]);
    assert.deepEqual(ids("twit"), ["x"]);
    assert.deepEqual(ids("nautilus"), ["org.gnome.Nautilus"]);
    assert.deepEqual(ids("hidden"), []);
    assert.deepEqual(search.launcherResults(entries, "files", {})[0], {
        id: "org.gnome.Nautilus",
        name: "Files",
        genericName: "",
        icon: "org.gnome.Nautilus",
    });
});
