#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
cp -n .env.example .env 2>/dev/null || true
while IFS='=' read -r key value; do
  case "$key" in
    ""|\#*) continue ;;
  esac
  if ! grep -q "^${key}=" .env; then
    printf '%s=%s\n' "$key" "$value" >> .env
  fi
done < .env.example
mode="$(sed -n 's/^MODE=//p' .env | tail -n 1)"
camera_device="$(sed -n 's/^CAMERA_DEVICE=//p' .env | tail -n 1)"
camera_device="${camera_device:-/dev/video0}"
host_port="${HOST_PORT:-$(sed -n 's/^HOST_PORT=//p' .env | tail -n 1)}"
host_port="${host_port:-5001}"
compose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose "$@"
  else
    docker-compose "$@"
  fi
}
if [ "${mode:-mock}" = "camera" ]; then
  if [ -e "$camera_device" ]; then
    compose -f docker-compose.yml -f docker-compose.camera.yml up -d --build
  else
    echo "Camera device $camera_device not found; starting camera mode without mapping it. Connect the webcam and restart the backend." >&2
    INSTALL_CAMERA=1 compose up -d --build
  fi
else
  compose up -d --build
fi
for i in {1..30}; do
  if curl -fsS "http://127.0.0.1:${host_port}/api/health" >/dev/null 2>&1; then
    echo "Christmas Station backend is ready"
    exit 0
  fi
  sleep 1
done
echo "Backend did not become ready" >&2
exit 1
