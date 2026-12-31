# Wallpaper picker

Requires `find` to list images and `awww` to query and set the wallpaper.

Super + Alt + W runs `qs -c bilskirnir ipc call popup
toggle wallpaper`. It opens centred on the focused output, like the launcher, and
shows a three-column thumbnail grid of the JPEG, PNG, WebP, and GIF images under
`~/Pictures/walls` (subdirectories included, sorted by path), listed with `find`
on each open. The image `awww query` reports is checked and selected first; the
grid scrolls past three rows. Arrows or hjkl move (sideways wraps), Tab and
Shift+Tab step, and Enter, Space, or a click runs `awww img` on it for every
output and closes the picker.
