#!/usr/bin/env bash
set -euo pipefail
export DISPLAY="${DISPLAY:-:0}"
for i in {1..60}; do
  curl -fsS http://127.0.0.1:5000/api/health >/dev/null && break
  sleep 1
done
if ! curl -fsS http://127.0.0.1:5000/api/health >/dev/null; then
  echo "Christmas Station backend is unavailable" >&2
  exit 1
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
exec "$browser" "${args[@]}" http://127.0.0.1:5000/
