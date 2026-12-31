/** A number with a bound on its rounding error, which tells a real difference from float noise. */
interface Approximate {
    value: number;
    error: number;
}

// Whole numbers worked out from exact ones are exact; anything else rounds.
function rounded(value: number, error: number): Approximate {
    const exact = error === 0 && Number.isSafeInteger(value);
    return { value, error: exact ? 0 : error + Math.abs(value) * Number.EPSILON };
}

function add(a: Approximate, b: Approximate): Approximate {
    const value = a.value + b.value;
    const part = value - a.value;
    const lost = Math.abs(a.value - (value - part) + (b.value - part));
    const error = a.error + b.error + lost;
    return Math.abs(value) <= error ? { value: 0, error: 0 } : { value, error };
}

function multiply(a: Approximate, b: Approximate): Approximate {
    return rounded(a.value * b.value, Math.abs(a.value) * b.error + Math.abs(b.value) * a.error);
}

function divide(a: Approximate, b: Approximate): Approximate {
    const value = a.value / b.value;
    if (a.error === 0 && b.error === 0 && a.value % b.value === 0) return { value, error: 0 };
    const error = (a.error + Math.abs(value) * b.error) / Math.abs(b.value);
    // Not `rounded`: a quotient can round to a whole number.
    return { value, error: error + Math.abs(value) * Number.EPSILON };
}

function power(a: Approximate, b: Approximate): Approximate {
    const value = a.value ** b.value;
    if (a.value === 0) return { value, error: 0 };
    const relative =
        Math.abs(b.value) * (a.error / Math.abs(a.value)) + Math.abs(Math.log(Math.abs(a.value))) * b.error;
    const exact = b.value >= 0 && Number.isInteger(b.value);
    return rounded(value, Math.abs(value) * (relative + (exact ? 0 : Number.EPSILON)));
}

function negate({ value, error }: Approximate): Approximate {
    return { value: -value, error };
}

/** The result of a complete calculation, or "" for any other text, plain numbers included. */
export function calculate(text: string): string {
    // Deeply nested pasted text would overflow the stack.
    if (text.length > 200) return "";
    const tokens = text.match(/\d+(?:[.,]\d+)?|[.,]\d+|\S/g) ?? [];
    let next = 0;
    let operations = 0;
    let valid = true;
    // Checked at each step: `NaN ** 0` and `1 / Infinity` would hide a failure.
    const checked = (number: Approximate): Approximate => {
        if (!Number.isFinite(number.value)) valid = false;
        return number;
    };
    const take = (...symbols: string[]): boolean => {
        if (!symbols.includes(tokens[next])) return false;
        next++;
        return true;
    };
    const operator = (...symbols: string[]): boolean => {
        const found = take(...symbols);
        if (found) operations++;
        return found;
    };
    const atom = (): Approximate => {
        if (take("(")) {
            const inner = sum();
            if (!take(")")) valid = false;
            return inner;
        }
        return checked(rounded(Number((tokens[next++] ?? "?").replace(",", ".")), 0));
    };
    const signed = (): Approximate => {
        if (take("-")) return negate(signed());
        const base = atom();
        return operator("^") ? checked(power(base, signed())) : base;
    };
    const product = (): Approximate => {
        let result = signed();
        for (;;) {
            if (operator("*", "×", "x", "X")) result = checked(multiply(result, signed()));
            else if (operator("/", "÷")) result = checked(divide(result, signed()));
            else return result;
        }
    };
    // A declaration, since QML warns when `atom` uses a later const.
    function sum(): Approximate {
        let result = product();
        for (;;) {
            if (operator("+")) result = checked(add(result, product()));
            else if (operator("-")) result = checked(add(result, negate(product())));
            else return result;
        }
    }
    const { value } = sum();
    if (!valid || next !== tokens.length || operations === 0) return "";
    return String(Number.isSafeInteger(value) ? value : Number(value.toPrecision(12)));
}
