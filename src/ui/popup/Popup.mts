// A keyboard summon follows focus, but only to outputs whose popup layer
// holds that popup; bar popups exist only on outputs with a bar.
export function popupOutput(focused: string, outputs: string[]): string {
    return outputs.includes(focused) ? focused : (outputs[0] ?? "");
}

// Centre a popup under its bar button, kept `margin` inside the screen edges.
export function popupX(anchorCenter: number, width: number, screenWidth: number, margin: number): number {
    const x = Math.round(anchorCenter - width / 2);
    return Math.max(margin, Math.min(x, screenWidth - width - margin));
}
