#!/usr/bin/env bash
set -euo pipefail
systemctl --user daemon-reload
systemctl --user import-environment DISPLAY XAUTHORITY DBUS_SESSION_BUS_ADDRESS XDG_SESSION_TYPE
systemctl --user start christmas-kiosk.service
