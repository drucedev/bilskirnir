import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as audio from "#logic/features/audio/Audio";

test("audio menu sets volume, mutes, and picks devices", () => componentTest(import.meta.dirname, "audio.qml"));
test("volume steps clamp, avoid float drift, and wheel notches carry over", () => {
    assert.equal(audio.stepVolume(0.5, 1), 0.55);
    assert.equal(audio.stepVolume(0.55, -2), 0.45);
    assert.equal(audio.stepVolume(0.99, 1), 1);
    assert.equal(audio.stepVolume(0.01, -1), 0);
    assert.deepEqual(audio.wheelSteps(0, 60), { steps: 0, remainder: 60 });
    assert.deepEqual(audio.wheelSteps(60, 60), { steps: 1, remainder: 0 });
    assert.deepEqual(audio.wheelSteps(0, -250), { steps: -2, remainder: -10 });
    assert.equal(audio.micIcon(true), "\uf131");
    assert.equal(audio.micIcon(false), "\uf130");
    assert.deepEqual(
        [audio.audioIcon(0.2, false, false), audio.audioIcon(0.5, false, false), audio.audioIcon(1, false, false)],
        ["\uf026", "\uf027", "\uf028"],
    );
    assert.equal(audio.audioIcon(0.5, true, true), "\uf026");
    assert.equal(audio.audioIcon(0.5, false, true), "\uf025");
});

test("audio rows list output then input devices without streams or silent nodes", () => {
    const node = (id: number, name: string, isSink: boolean, extra: Partial<audio.AudioNode> = {}) => ({
        id,
        name,
        description: `${name} description`,
        nickname: "",
        isSink,
        isStream: false,
        audio: {},
        ...extra,
    });
    const nodes = [
        node(56, "yeti-out", true, { nickname: "Yeti X" }),
        node(55, "hdmi", true, { nickname: "DELL U2720Q" }),
        node(57, "yeti-in", false, { nickname: "Yeti X" }),
        node(83, "player", true, { isStream: true }),
        node(31, "Dummy-Driver", false, { audio: null }),
        node(60, "plain", false),
    ];
    const rows = audio.audioRows(nodes);
    assert.deepEqual(
        rows.map((row) => [row.section, row.header, row.id, row.label]),
        [
            ["output", "Output", -1, "Output"],
            ["output", "", 55, "DELL U2720Q"],
            ["output", "", 56, "Yeti X"],
            ["input", "Input", -1, "Input"],
            ["input", "", 60, "plain description"],
            ["input", "", 57, "Yeti X"],
        ],
    );
    assert.equal(audio.audioRowNode(rows[2], nodes), nodes[0]);
    assert.equal(audio.audioRowNode({ ...rows[2], name: "reused-id" }, nodes), null);
    assert.equal(audio.audioRows([]).length, 2);
});
