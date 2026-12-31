// Use local calendar fields, then UTC arithmetic so DST cannot shift the week.
export function isoWeek(date: Date): number {
    const day = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    day.setUTCDate(day.getUTCDate() + 4 - (day.getUTCDay() || 7));
    const start = Date.UTC(day.getUTCFullYear(), 0, 1);
    return Math.ceil(((day.getTime() - start) / 86400000 + 1) / 7);
}

export function clockFormat(date: Date, alternate: boolean): string {
    if (!alternate) return "dddd HH:mm";
    const week = String(isoWeek(date)).padStart(2, "0");
    return `dd MMMM 'W${week}' yyyy`;
}
