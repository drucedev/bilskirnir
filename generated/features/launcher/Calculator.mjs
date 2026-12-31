// Whole numbers worked out from exact ones are exact; anything else rounds.
function rounded(value, error) {
    const exact = error === 0 && Number.isSafeInteger(value);
    return { value, error: exact ? 0 : error + Math.abs(value) * Number.EPSILON };
}
function add(a, b) {
    const value = a.value + b.value;
    const part = value - a.value;
    const lost = Math.abs(a.value - (value - part) + (b.value - part));
    const error = a.error + b.error + lost;
    return Math.abs(value) <= error ? { value: 0, error: 0 } : { value, error };
}
function multiply(a, b) {
    return rounded(a.value * b.value, Math.abs(a.value) * b.error + Math.abs(b.value) * a.error);
}
function divide(a, b) {
    const value = a.value / b.value;
    if (a.error === 0 && b.error === 0 && a.value % b.value === 0)
        return { value, error: 0 };
    const error = (a.error + Math.abs(value) * b.error) / Math.abs(b.value);
    // Not `rounded`: a quotient can round to a whole number.
    return { value, error: error + Math.abs(value) * Number.EPSILON };
}
function power(a, b) {
    const value = a.value ** b.value;
    if (a.value === 0)
        return { value, error: 0 };
    const relative = Math.abs(b.value) * (a.error / Math.abs(a.value)) + Math.abs(Math.log(Math.abs(a.value))) * b.error;
    const exact = b.value >= 0 && Number.isInteger(b.value);
    return rounded(value, Math.abs(value) * (relative + (exact ? 0 : Number.EPSILON)));
}
function negate({ value, error }) {
    return { value: -value, error };
}
/** The result of a complete calculation, or "" for any other text, plain numbers included. */
export function calculate(text) {
    var _a;
    // Deeply nested pasted text would overflow the stack.
    if (text.length > 200)
        return "";
    const tokens = (_a = text.match(/\d+(?:[.,]\d+)?|[.,]\d+|\S/g)) !== null && _a !== void 0 ? _a : [];
    let next = 0;
    let operations = 0;
    let valid = true;
    // Checked at each step: `NaN ** 0` and `1 / Infinity` would hide a failure.
    const checked = (number) => {
        if (!Number.isFinite(number.value))
            valid = false;
        return number;
    };
    const take = (...symbols) => {
        if (!symbols.includes(tokens[next]))
            return false;
        next++;
        return true;
    };
    const operator = (...symbols) => {
        const found = take(...symbols);
        if (found)
            operations++;
        return found;
    };
    const atom = () => {
        var _a;
        if (take("(")) {
            const inner = sum();
            if (!take(")"))
                valid = false;
            return inner;
        }
        return checked(rounded(Number(((_a = tokens[next++]) !== null && _a !== void 0 ? _a : "?").replace(",", ".")), 0));
    };
    const signed = () => {
        if (take("-"))
            return negate(signed());
        const base = atom();
        return operator("^") ? checked(power(base, signed())) : base;
    };
    const product = () => {
        let result = signed();
        for (;;) {
            if (operator("*", "×", "x", "X"))
                result = checked(multiply(result, signed()));
            else if (operator("/", "÷"))
                result = checked(divide(result, signed()));
            else
                return result;
        }
    };
    // A declaration, since QML warns when `atom` uses a later const.
    function sum() {
        let result = product();
        for (;;) {
            if (operator("+"))
                result = checked(add(result, product()));
            else if (operator("-"))
                result = checked(add(result, negate(product())));
            else
                return result;
        }
    }
    const { value } = sum();
    if (!valid || next !== tokens.length || operations === 0)
        return "";
    return String(Number.isSafeInteger(value) ? value : Number(value.toPrecision(12)));
}
