// A keyboard summon follows focus, but only to outputs whose popup layer
// holds that popup; bar popups exist only on outputs with a bar.
export function popupOutput(focused, outputs) {
    var _a;
    return outputs.includes(focused) ? focused : ((_a = outputs[0]) !== null && _a !== void 0 ? _a : "");
}
// Centre a popup under its bar button, kept `margin` inside the screen edges.
export function popupX(anchorCenter, width, screenWidth, margin) {
    const x = Math.round(anchorCenter - width / 2);
    return Math.max(margin, Math.min(x, screenWidth - width - margin));
}
