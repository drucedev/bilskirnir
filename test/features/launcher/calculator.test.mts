import assert from "node:assert/strict";
import { test } from "node:test";
import * as calculator from "#logic/features/launcher/Calculator";

test("calculations follow precedence and accept typed operator variants", () => {
    const cases = {
        "2+3*4": "14",
        " ( 2 + 3 ) * 4 ": "20",
        "10-2-3": "5",
        "12/3/2": "2",
        "2^3^2": "512",
        "-2^2": "-4",
        "2^-1": "0.5",
        "3*-2": "-6",
        "3x4": "12",
        "3×4÷2": "6",
        "1,5+.5": "2",
        "10/4": "2.5",
    };
    for (const [text, result] of Object.entries(cases)) assert.equal(calculator.calculate(text), result, text);
});

test("calculations hide float noise but keep whole numbers exact", () => {
    assert.equal(calculator.calculate("0.1+0.2"), "0.3");
    assert.equal(calculator.calculate("0.3-0.2-0.1"), "0");
    assert.equal(calculator.calculate("1.1*1.1-1.21"), "0");
    assert.equal(calculator.calculate("1.1^2-1.21"), "0");
    assert.equal(calculator.calculate("0.7/0.1-7"), "0");
    assert.equal(calculator.calculate("10^15+0.5-10^15"), "0.5");
    assert.equal(calculator.calculate("10^15/2+0.125-10^15/2"), "0.125");
    assert.equal(calculator.calculate("1234567*1234567"), "1524155677489");
    assert.equal(calculator.calculate("10^21"), "1e+21");
});

test("text that is not a complete calculation has no result", () => {
    for (const text of ["", "7", "-7", "(7)", "12*", "(1+2", "1+2)", "1 2+3", "1.2.3+1", "x", "x11", "7zip", "2+a"])
        assert.equal(calculator.calculate(text), "", text);
    assert.equal(calculator.calculate(`${"(".repeat(50000)}1+1${")".repeat(50000)}`), "");
    for (const text of ["1/0", "0/0", "10^999", "2+a^0", "1/(1/0)", "1/(0.3-0.2-0.1)"])
        assert.equal(calculator.calculate(text), "", text);
});
