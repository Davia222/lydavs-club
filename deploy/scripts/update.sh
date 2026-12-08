#!/usr/bin/env bash
# Pull the newest images and restart only what changed. Run by the systemd timer every minute,
# or by hand:  sudo systemctl start club-update.service
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/club}"
cd "$APP_DIR"

# Never run two updates at once.
exec 9>/run/club-update.lock
flock -n 9 || { echo "another update is already running"; exit 0; }

docker compose pull --quiet
# Recreates only containers whose image changed. --wait blocks until healthchecks pass,
# so a broken release makes this script (and the systemd unit) fail loudly.
docker compose up -d --remove-orphans --wait --wait-timeout 120
docker image prune -f --filter "until=168h" >/dev/null
echo "deploy ok: $(docker compose ps --format '{{.Service}}={{.Image}}' | tr '\n' ' ')"
