import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as wallpaper from "#logic/features/wallpaper/Wallpaper";

test("wallpaper menu lists images, marks the current one, and applies with awww", () =>
    componentTest(import.meta.dirname, "wallpaper.qml"));
test("wallpapers list images and the ones awww shows", () => {
    assert.deepEqual(wallpaper.wallpaperFiles("nix2.png\nnotes.txt\n\nart/b c.JPG\nanime.webp\n"), [
        "anime.webp",
        "art/b c.JPG",
        "nix2.png",
    ]);
    const query = [
        ": HDMI-A-5: 1440x2560, scale: 1.5, currently displaying: image: /w/a b.png",
        ": DP-5: 2560x1440, scale: 1, currently displaying: image: /w/a b.png",
        ": DP-6: 1920x1080, scale: 1, currently displaying: color: 000000",
    ].join("\n");
    assert.deepEqual(wallpaper.awwwImages(query), ["/w/a b.png"]);
    assert.equal(wallpaper.fileUrl("/w/a b#1?.png"), "file:///w/a%20b%231%3F.png");
});

test("grid steps wrap sideways and stop at the top and bottom", () => {
    assert.equal(wallpaper.gridStep(3, 1, 0, 4, 3), 0);
    assert.equal(wallpaper.gridStep(0, -1, 0, 4, 3), 3);
    assert.equal(wallpaper.gridStep(1, 0, 1, 4, 3), 1);
    assert.equal(wallpaper.gridStep(0, 0, 1, 4, 3), 3);
    assert.equal(wallpaper.gridStep(3, 0, -1, 4, 3), 0);
    assert.equal(wallpaper.gridStep(0, 0, -1, 4, 3), 0);
    assert.equal(wallpaper.gridStep(0, 1, 0, 0, 3), 0);
});
