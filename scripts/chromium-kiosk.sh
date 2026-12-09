#!/usr/bin/env bash
set -euo pipefail
export DISPLAY="${DISPLAY:-:0}"
project_dir="$(cd "$(dirname "$0")/.." && pwd)"
host_port="${HOST_PORT:-$(sed -n 's/^HOST_PORT=//p' "$project_dir/.env" | tail -n 1)}"
host_port="${host_port:-5001}"
for i in {1..60}; do
  curl -fsS "http://127.0.0.1:${host_port}/api/health" >/dev/null && break
  sleep 1
done
if ! curl -fsS "http://127.0.0.1:${host_port}/api/health" >/dev/null; then
  echo "Christmas Station backend is unavailable" >&2
  exit 1
fi
if command -v gsettings >/dev/null 2>&1; then
  gsettings set org.gnome.desktop.session idle-delay 0
  gsettings set org.gnome.desktop.screensaver lock-enabled false
  gsettings set org.gnome.desktop.screensaver idle-activation-enabled false
fi
if [ "${XDG_SESSION_TYPE:-}" != "wayland" ] && command -v xset >/dev/null 2>&1; then
  xset s off
  xset s noblank
  xset -dpms
fi
browser="$(command -v chromium || command -v chromium-browser || true)"
if [ -z "$browser" ]; then
  echo "Chromium is not installed" >&2
  exit 1
fi
args=(--kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble
      --password-store=basic
      --disable-pinch --overscroll-history-navigation=0
      --check-for-update-interval=31536000)
if [ "${XDG_SESSION_TYPE:-}" = "wayland" ] || [ -n "${WAYLAND_DISPLAY:-}" ]; then
  args+=(--ozone-platform=wayland)
fi
exec "$browser" "${args[@]}" "http://127.0.0.1:${host_port}/"
