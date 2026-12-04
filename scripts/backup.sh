#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p data/backups
if [ -f data/christmas.db ]; then
  timestamp="$(date +%Y%m%d-%H%M%S)"
  cp -p data/christmas.db "data/backups/christmas-$timestamp.db"
  echo "Backup created"
else
  echo "Database not found" >&2
  exit 1
fi
