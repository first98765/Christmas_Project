#!/usr/bin/env bash
set -euo pipefail

if [ "$(uname -m)" != "aarch64" ] && [ "$(uname -m)" != "armv7l" ]; then
  echo "Warning: this installer is intended for Raspberry Pi OS."
fi

sudo apt-get update
sudo apt-get install -y ca-certificates curl chromium docker.io docker-compose v4l-utils
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
if [ ! -f "$project_dir/.env" ]; then
  sed 's/^MODE=.*/MODE=camera/' "$project_dir/.env.example" > "$project_dir/.env"
fi

sudo install -m 0644 "$project_dir/systemd/christmas-backend.service" /etc/systemd/system/christmas-backend.service
sudo systemctl daemon-reload
sudo systemctl enable --now christmas-backend.service

install -d "$HOME/.config/systemd/user" "$HOME/.config/labwc"
install -m 0644 "$project_dir/systemd/christmas-kiosk.service" "$HOME/.config/systemd/user/christmas-kiosk.service"
autostart="$HOME/.config/labwc/autostart"
marker="# Christmas Station kiosk startup"
if ! grep -Fq "$marker" "$autostart" 2>/dev/null; then
  {
    [ ! -f "$autostart" ] || cat "$autostart"
    printf '\n%s\nsystemctl --user import-environment WAYLAND_DISPLAY DISPLAY XDG_RUNTIME_DIR DBUS_SESSION_BUS_ADDRESS XDG_SESSION_TYPE\nsystemctl --user start christmas-kiosk.service\n' "$marker"
  } > "$autostart.tmp"
  mv "$autostart.tmp" "$autostart"
fi
systemctl --user daemon-reload 2>/dev/null || true
systemctl --user enable christmas-kiosk.service 2>/dev/null || true

echo "Install complete. Reboot the Pi to start the backend and kiosk in the labwc session."
