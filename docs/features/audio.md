# Audio

Requires Quickshell's PipeWire support.

Left-click toggles the audio popup, middle-click mutes output,
right-click mutes the microphone, and scroll changes output volume in 5% steps,
capped at 100%. Muted output is red, an open popup mauve; a muted microphone
adds a red crossed-out mic. Hover shows volume and microphone mute.
The popup has Output and Input sections: a volume row (mute icon, slider,
percentage) and the PipeWire devices, with a check on the default. Arrows or
j/k move, Left/Right or h/l change the selected section's volume, m mutes it,
and Enter or Space mutes on a volume row or makes a device the default. Clicks
and scrolling work on the same rows. `ipc call popup toggle audio` opens it
centred.
