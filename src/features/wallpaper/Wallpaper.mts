/** Image paths relative to the wallpaper directory, from `find -printf '%P\\n'`, sorted. */
export function wallpaperFiles(text: string): string[] {
    return text
        .split("\n")
        .filter((line) => /\.(jpe?g|png|webp|gif)$/i.test(line))
        .sort();
}

/** The images `awww query` reports on any output. */
export function awwwImages(text: string): string[] {
    const images: string[] = [];
    for (const line of text.split("\n")) {
        const match = /currently displaying: image: (.+)$/.exec(line);
        if (match && !images.includes(match[1])) images.push(match[1]);
    }
    return images;
}

/**
 * Moves a grid selection: horizontal steps wrap through the whole list,
 * vertical steps move a row and stop at the edges.
 */
export function gridStep(index: number, dx: number, dy: number, count: number, columns: number): number {
    if (count === 0) return 0;
    if (dx !== 0) return (index + dx + count) % count;
    const next = index + dy * columns;
    return next >= 0 && next < count ? next : index;
}

/** A file:// URL for an absolute path, with every path segment encoded. */
export function fileUrl(path: string): string {
    return `file://${path.split("/").map(encodeURIComponent).join("/")}`;
}
