# Network

Requires Quickshell's Networking support and NetworkManager's `nmcli`.

Wired/Wi-Fi/disconnected icon and signal strength, preferring connected
wired devices when both are up. With no wired link, disabled Wi-Fi shows a red
Wi-Fi-off icon. Hover fetches the interface's IP address and, on wired, shows
the Wi-Fi state; a hardware rfkill block is named in the tooltip. Left-click
toggles the network popup (mauve while open): a connected wired device, a Wi-Fi
switch, and the named networks in range, connected first, then saved ones, then
by signal, with a lock on secured ones. The Wi-Fi device scans only while the
popup is open, and the list scrolls past eight networks. Arrows or j/k move;
Enter, Space, or a click toggles Wi-Fi, disconnects the connected network,
joins a saved or open one, or asks for a new network's password in a field
below the list (Enter joins, Esc cancels). A rejected password asks again;
other failures show a message. Delete, f, or right-click forgets a saved
network on the second press within four seconds. Enterprise (802.1X) networks
are not joined here; the popup points to `nmtui`.
