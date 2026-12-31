import assert from "node:assert/strict";
import { test } from "node:test";
import { componentTest } from "../../support/quickshell.mts";
import * as network from "#logic/features/network/Network";

test("network menu switches Wi-Fi, joins, asks for passwords, and forgets", () =>
    componentTest(import.meta.dirname, "network.qml"));
test("network icon distinguishes Wi-Fi off from disconnected", () => {
    assert.equal(network.networkIcon("off", 0), "󰤭");
    assert.equal(network.networkIcon("disconnected", 0), "󰤮");
    assert.equal(network.networkIcon("wired", 0), "󰈀");
});

test("Wi-Fi rows lead with the connected and saved networks", () => {
    const net = (name: string, signalStrength: number, extra: Partial<network.WifiNetworkLike> = {}) => ({
        name,
        signalStrength,
        connected: false,
        known: false,
        stateChanging: false,
        security: 3,
        ...extra,
    });
    const open = [10];
    const enterprise = [2];
    const rows = network.wifiRows(
        [
            net("strong", 0.9),
            null,
            net("", 1),
            net("cafe", 0.5, { security: 10 }),
            net("saved", 0.2, { known: true }),
            net("home", 0.6, { connected: true }),
            net("office", 0.5, { security: 2 }),
        ],
        open,
        enterprise,
    );
    assert.deepEqual(
        rows.map((row) => row.name),
        ["home", "saved", "strong", "cafe", "office"],
    );
    assert.deepEqual(
        rows.map((row) => network.wifiAction(row)),
        ["disconnect", "connect", "password", "connect", "unsupported"],
    );
    assert.equal(rows[3].secure, false);
    assert.equal(rows[4].enterprise, true);
    const objects = [net("a", 1), net("b", 1)];
    assert.equal(network.wifiNetwork("b", objects), objects[1]);
    assert.equal(network.wifiNetwork("", objects), null);
    assert.equal(network.wifiNetwork("gone", objects), null);
});

test("network tooltip reports Wi-Fi radio state", () => {
    const radio = (enabled: boolean, hardware = true): network.Radio => ({ enabled, hardware });
    assert.equal(network.networkTooltip("wlan0", "10.0.0.2", "wifi", radio(true)), "wlan0: 10.0.0.2");
    assert.equal(network.networkTooltip("enp1", "", "wired", radio(true)), "enp1: Reading IP address…\nWi-Fi: on");
    assert.equal(network.networkTooltip("enp1", "10.0.0.3", "wired", radio(false)), "enp1: 10.0.0.3\nWi-Fi: off");
    assert.equal(
        network.networkTooltip("enp1", "10.0.0.3", "wired", radio(true, false)),
        "enp1: 10.0.0.3\nWi-Fi blocked by hardware switch",
    );
    assert.equal(network.networkTooltip("", "", "off", radio(false)), "Wi-Fi off");
    assert.equal(network.networkTooltip("", "", "off", radio(true, false)), "Wi-Fi blocked by hardware switch");
    assert.equal(network.networkTooltip("", "", "disconnected", radio(true)), "Disconnected");
});
