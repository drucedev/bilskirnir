#!/usr/bin/env bash
# Runs the shell in a real Hyprland with two virtual monitors and checks it.
# Hyprland cannot start headless, so it is nested in a headless labwc. The
# sandbox hides the seat, session bus, home, and running compositor.
# shellcheck disable=SC2329 # check invokes functions by name.
set -euo pipefail

if [ "${1:-}" != --inside ]; then
	repo=$(cd "$(dirname "$0")/.." && pwd)
	node=
	# Mesa only: NVIDIA's driver needs more devices than a render node.
	for path in /sys/class/drm/renderD*; do
		case $(basename "$(readlink -f "$path/device/driver")") in
		nvidia) ;;
		*) [ ! -e "/dev/dri/${path##*/}" ] || node=/dev/dri/${path##*/} ;;
		esac
	done
	[ -n "$node" ] || {
		echo "error: no Mesa render node in /dev/dri" >&2
		exit 1
	}
	out=$(mktemp -d /tmp/bilskirnir-hyprland-XXXXXX)
	echo "Logs and screenshots: $out"
	binds=()
	for path in /nix /etc /bin /usr /sys /run/current-system /run/opengl-driver; do
		[ ! -e "$path" ] || binds+=(--ro-bind "$path" "$path")
	done
	mesa=/run/opengl-driver/share/glvnd/egl_vendor.d/50_mesa.json
	[ ! -e "$mesa" ] || binds+=(--setenv __EGL_VENDOR_LIBRARY_FILENAMES "$mesa")
	exec bwrap --unshare-pid --unshare-net --unshare-ipc --die-with-parent --clearenv \
		"${binds[@]}" --proc /proc --dev /dev --dev-bind "$node" "$node" --tmpfs /tmp \
		--ro-bind "$repo" /repo --bind "$out" /out --dir /home/test --perms 0700 --dir /run/user/test \
		--setenv PATH "$PATH" --setenv HOME /home/test --setenv XDG_RUNTIME_DIR /run/user/test \
		--setenv LC_ALL C.UTF-8 --setenv LIBSEAT_BACKEND noop --setenv QT_QPA_PLATFORM wayland \
		--setenv WLR_BACKENDS headless --setenv WLR_RENDER_DRM_DEVICE "$node" \
		bash /repo/scripts/test-hyprland.sh --inside
fi

failed=0
# check LABEL EXPECTED COMMAND...: retries, as the bar and compositor settle asynchronously.
check() {
	local label=$1 expected=$2 actual=
	shift 2
	for _ in $(seq 50); do
		actual=$("$@" 2>/dev/null) || true
		if [ "$actual" = "$expected" ]; then
			echo "ok: $label"
			return
		fi
		sleep 0.1
	done
	printf 'FAIL: %s\n  expected: %s\n  actual:   %s\n' "$label" "$expected" "$actual"
	failed=1
}
dispatch() { hyprctl dispatch "$1" >/dev/null; }
workspace() { hyprctl -j activeworkspace | jq -r .address; }
window() { hyprctl -j activewindow | jq -r .class; }
alive() { if pgrep -f "$1" >/dev/null; then echo yes; else echo no; fi; }
# The first key from a new virtual keyboard is lost, so send a harmless one.
keys() { wtype -k Shift_L -s 200 "$@"; }

cat >/tmp/hyprland.lua <<'EOF'
hl.monitor({ output = "DP-5", mode = "1280x720@60", position = "0x0", scale = 1 })
hl.monitor({ output = "HDMI-A-5", mode = "1280x720@60", position = "auto-right", scale = 1 })
hl.monitor({ output = "WAYLAND-1", disabled = true })
for id, name in ipairs({ "terminal", "code", "apps", "discord", "browser" }) do
    hl.workspace_rule({ workspace = tostring(id), monitor = id < 4 and "DP-5" or "HDMI-A-5", default_name = name, persistent = true })
end
hl.config({ binds = { workspace_back_and_forth = true }, misc = { force_default_wallpaper = 0, disable_hyprland_logo = true } })
hl.env("FROM_COMPOSITOR", "yes")
EOF
labwc -s "Hyprland --config /tmp/hyprland.lua" >/out/hyprland.log 2>&1 &
display=
for _ in $(seq 100); do
	HYPRLAND_INSTANCE_SIGNATURE=$(ls "$XDG_RUNTIME_DIR/hypr" 2>/dev/null) || true
	export HYPRLAND_INSTANCE_SIGNATURE
	display=$(hyprctl -j instances 2>/dev/null | jq -r '.[0].wl_socket // ""' 2>/dev/null) || true
	if [ -n "$display" ] && hyprctl version >/dev/null 2>&1; then break; fi
	display=
	sleep 0.1
done
[ -n "$display" ] || {
	echo "error: Hyprland did not start" >&2
	exit 1
}
export WAYLAND_DISPLAY=$display
hyprctl output create headless DP-5 >/dev/null
hyprctl output create headless HDMI-A-5 >/dev/null
check "Hyprland has both monitors" "DP-5 HDMI-A-5" sh -c 'hyprctl -j monitors | jq -r "[.[].name] | sort | join(\" \")"'

# A copy, so the user's local.json does not choose the outputs.
mkdir /tmp/shell /tmp/probe
cp -r /repo/shell.qml /repo/src /repo/generated /tmp/shell
cp -r /repo/src /repo/generated /tmp/probe
cat >/tmp/probe/shell.qml <<'EOF'
import Quickshell
import Quickshell.Io
import "src/compositor" as Backend

ShellRoot {
  Backend.Hyprland {
    id: service
  }
  IpcHandler {
    function focus(id: string): void {
      service.focus(id);
      service.focus(id);
    }
    function state(): string {
      const app = service.focusedWindow ? service.focusedWindow.app_id : "none";
      return service.workspaces.map(item => item.idx + (item.is_focused ? "*" : "")).join(" ") + ", " + service.focusedOutput + ", " + app;
    }

    target: "probe"
  }
}
EOF
probe() { qs -p /tmp/probe ipc call probe "$@"; }
qs -p /tmp/probe >/out/probe.log 2>&1 &
dispatch 'hl.dsp.focus({ workspace = 2 })'
check "workspaces are listed" "1 2* 3 4 5, DP-5, none" probe state
probe focus 4
check "focusing twice crosses monitors and stays" "1 2 3 4* 5, HDMI-A-5, none" probe state
check "Hyprland agrees" 4 workspace
dispatch 'hl.dsp.exec_cmd("foot -a first sleep 1000")'
check "the focused app is reported" "1 2 3 4* 5, HDMI-A-5, first" probe state
dispatch 'hl.dsp.focus({ workspace = "name:mail box" })'
check "unnumbered workspaces come last" "1 2 3 4 5 mail box*, HDMI-A-5, none" probe state
probe focus 1
check "focusing by number ignores default_name" "1* 2 3 4 5 mail box, DP-5, none" probe state
dispatch 'hl.dsp.exec_cmd("foot -a hidden sleep 1000", { workspace = "special:magic" })'
check "special workspaces are hidden" "1* 2 3 4 5 mail box, DP-5, hidden" probe state
dispatch 'hl.dsp.workspace.toggle_special("magic")'

apps=$HOME/.local/share/applications
mkdir -p "$apps" "$HOME/my dir's"
cat >/tmp/record <<'EOF'
#!/bin/sh
{ pwd && printf '<%s>' "$@" && echo " $FROM_COMPOSITOR$FROM_BAR"; } >/out/launch
exec foot -a recorder sleep 1000
EOF
cat >/tmp/interactive <<'EOF'
#!/bin/sh
echo "$1" >/out/terminal
exec sleep 1000
EOF
chmod +x /tmp/record /tmp/interactive
printf '[Desktop Entry]\nType=Application\nName=Recorder\nExec=/tmp/record "a b" "<x>; é"\nPath=%s\n' "$HOME/my dir's" >"$apps/recorder.desktop"
printf '[Desktop Entry]\nType=Application\nName=Interactive\nExec=/tmp/interactive "one two"\nTerminal=true\n' >"$apps/interactive.desktop"

bar=
start_bar() {
	FROM_BAR=leaked qs -p /tmp/shell >>/out/bar.log 2>&1 &
	bar=$!
	check "the bar is on both monitors" 2 sh -c 'hyprctl -j layers | grep -c quickshell-bar'
}
popup() { qs -p /tmp/shell ipc call popup "$@"; }
centre() { grim -g "$1,260 400x200" - | sha256sum; }
start_bar
dispatch 'hl.dsp.focus({ workspace = 2 })'
dispatch 'hl.dsp.focus({ workspace = 5 })'
check "workspace 5 is focused" 5 workspace
sleep 1
left=$(centre 440) right=$(centre 1720)
popup toggle launcher
sleep 1
grim /out/launcher.png
check "the launcher stays off the other monitor" "$left" centre 440
if [ "$(centre 1720)" = "$right" ]; then
	echo "FAIL: the launcher opens on the focused monitor"
	failed=1
else
	echo "ok: the launcher opens on the focused monitor"
fi
keys recorder -s 400 -k Return
check "the launched app has focus" recorder window
check "arguments, directory, and environment are kept" "$HOME/my dir's
<a b><<x>; é> yes" cat /out/launch
kill "$bar"
wait "$bar" || true
check "launched apps outlive the bar" yes alive 'foot -a recorder'
start_bar
echo '{"outputs":[]}' >/tmp/shell/local.json
check "the launcher test has no bars" 0 sh -c 'hyprctl -j layers | grep -c quickshell-bar'
popup toggle launcher
sleep 1
keys interactive -s 400 -k Return
check "terminal apps run in a terminal" "one two" cat /out/terminal
echo '{}' >/tmp/shell/local.json
check "both bars return for power controls" 2 sh -c 'hyprctl -j layers | grep -c quickshell-bar'
popup toggle power
sleep 1
keys o
check "Log out ends Hyprland" gone sh -c 'hyprctl version >/dev/null || echo gone'
exit "$failed"
