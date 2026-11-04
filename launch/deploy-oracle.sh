#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
sudo install -d -m 755 /opt/tracker-waitlist
sudo install -m 644 server.mjs index.html privacy.html launch.js barlow-condensed.woff2 barlow-OFL.txt /opt/tracker-waitlist/
sudo install -m 644 tracker-waitlist.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable tracker-waitlist
sudo systemctl restart tracker-waitlist
for i in 1 2 3 4 5; do
  if curl -fsS http://127.0.0.1:3002/launch/ > /dev/null; then break; fi
  sleep 1
done
curl -fsS http://127.0.0.1:3002/launch/ > /dev/null
if ! sudo grep -Fq 'handle /launch/* {' /etc/caddy/Caddyfile; then
  candidate=$(mktemp)
  trap 'rm -f "$candidate"' EXIT
  sudo awk 'NR==1 {print; while ((getline line < "caddy.conf") > 0) print line; next} {print}' /etc/caddy/Caddyfile > "$candidate"
  sudo caddy validate --adapter caddyfile --config "$candidate"
  sudo cp -n /etc/caddy/Caddyfile /etc/caddy/Caddyfile.pre-waitlist
  sudo install -m 644 "$candidate" /etc/caddy/Caddyfile
  if ! sudo systemctl reload caddy; then
    sudo cp /etc/caddy/Caddyfile.pre-waitlist /etc/caddy/Caddyfile
    sudo systemctl reload caddy
    exit 1
  fi
fi
