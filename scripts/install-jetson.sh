#!/usr/bin/env bash
set -euo pipefail

if [ "$(id -u)" -eq 0 ]; then
  echo "Run this installer as the desktop user; it invokes sudo where needed." >&2
  exit 1
fi

if [ "$(uname -m)" != "aarch64" ]; then
  echo "This installer requires a 64-bit ARM Jetson Nano system." >&2
  exit 1
fi

if ! grep -qi ubuntu /etc/os-release || [ ! -r /etc/nv_tegra_release ]; then
  echo "Warning: this installer is intended for NVIDIA JetPack on Ubuntu." >&2
fi

project_dir="$(cd "$(dirname "$0")/.." && pwd)"
service_user="$(id -un)"
service_home="$(getent passwd "$service_user" | cut -d: -f6)"

packages=(ca-certificates curl chromium-browser docker.io docker-compose v4l-utils)
missing_packages=()
for package in "${packages[@]}"; do
  if ! dpkg-query -W -f='${db:Status-Status}' "$package" 2>/dev/null | grep -qx installed; then
    missing_packages+=("$package")
  fi
done
if [ "${#missing_packages[@]}" -gt 0 ]; then
  sudo apt-get update
  sudo apt-get install -y "${missing_packages[@]}"
fi
sudo usermod -aG docker "$service_user"
sudo systemctl enable --now docker

gdm_config=/etc/gdm3/custom.conf
if [ ! -f "$gdm_config" ]; then
  echo "GDM3 configuration not found at $gdm_config; cannot configure automatic login." >&2
  exit 1
fi

if [ ! -f "$project_dir/.env" ]; then
  cp "$project_dir/.env.example" "$project_dir/.env"
fi
if ! grep -Eq '^MODE=.+$' "$project_dir/.env"; then
  if grep -q '^MODE=' "$project_dir/.env"; then
    sed -i 's/^MODE=.*/MODE=camera/' "$project_dir/.env"
  else
    printf '\nMODE=camera\n' >> "$project_dir/.env"
  fi
fi

backend_unit="$(mktemp)"
kiosk_unit="$(mktemp)"
gdm_config_tmp="$(mktemp)"
trap 'rm -f "$backend_unit" "$kiosk_unit" "$gdm_config_tmp"' EXIT
sed -e "s|@PROJECT_DIR@|$project_dir|g" \
    -e "s|@SERVICE_USER@|$service_user|g" \
    "$project_dir/systemd/christmas-backend.service" > "$backend_unit"
sed "s|@PROJECT_DIR@|$project_dir|g" \
    "$project_dir/systemd/christmas-kiosk.service" > "$kiosk_unit"
awk -v login_user="$service_user" '
function is_section(line) {
  sub(/^[ \t]+/, "", line)
  sub(/[ \t]+$/, "", line)
  return substr(line, 1, 1) == "[" && substr(line, length(line), 1) == "]"
}
{
  if (is_section($0)) {
    section = $0
    sub(/^[ \t]+/, "", section)
    sub(/[ \t]+$/, "", section)
    in_daemon = section == "[daemon]"
    if (!in_daemon) print
    next
  }
  if (in_daemon) {
    setting = $0
    sub(/^[ \t]*/, "", setting)
    equals = index(setting, "=")
    key = equals ? substr(setting, 1, equals - 1) : setting
    gsub(/[ \t]/, "", key)
    if (key == "AutomaticLoginEnable" || key == "AutomaticLogin") next
    daemon_settings = daemon_settings $0 ORS
    next
  }
  print
}
END {
  print ""
  print "[daemon]"
  printf "%s", daemon_settings
  print "AutomaticLoginEnable=true"
  print "AutomaticLogin=" login_user
}' "$gdm_config" > "$gdm_config_tmp"
if ! awk -v login_user="$service_user" '
BEGIN { expected_user = "AutomaticLogin=" login_user }
$0 == "[daemon]" { sections++ }
$0 == "AutomaticLoginEnable=true" { enabled++ }
$0 == expected_user { user++ }
END { exit !(sections == 1 && enabled == 1 && user == 1) }
' "$gdm_config_tmp"; then
  echo "Could not safely normalize GDM automatic-login settings." >&2
  exit 1
fi
if [ ! -f "$gdm_config.christmas-station.bak" ]; then
  sudo cp -a "$gdm_config" "$gdm_config.christmas-station.bak"
fi
sudo install -m 0644 "$gdm_config_tmp" "$gdm_config"

sudo install -m 0644 "$backend_unit" /etc/systemd/system/christmas-backend.service
sudo systemctl daemon-reload
sudo systemctl enable --now christmas-backend.service

install -d "$service_home/.config/systemd/user" "$service_home/.config/autostart"
install -m 0644 "$kiosk_unit" "$service_home/.config/systemd/user/christmas-kiosk.service"
cat > "$service_home/.config/autostart/christmas-kiosk.desktop" <<EOF
[Desktop Entry]
Type=Application
Name=Christmas Station Kiosk
Exec=/bin/bash "$project_dir/scripts/start-kiosk-session.sh"
X-GNOME-Autostart-enabled=true
EOF
echo "Install complete. Reboot to enable passwordless desktop login and automatic kiosk startup."
