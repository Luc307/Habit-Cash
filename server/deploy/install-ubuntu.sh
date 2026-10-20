#!/usr/bin/env bash
# Install the compiled release on Ubuntu 24.04. Run as root.
set -euo pipefail
if [[ $EUID -ne 0 ]]; then
  echo 'Run this script with sudo.' >&2
  exit 1
fi
hostname=${1:?Pass the public API hostname.}
if [[ ! $hostname =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ ]]; then
  echo 'Invalid hostname.' >&2
  exit 1
fi
release=$(cd -- "$(dirname -- "$0")/.." && pwd)
test -f "$release/server/index.js"
test -f "$release/web/index.html"
node -e 'if (Number(process.versions.node.split(".")[0]) !== 24) process.exit(1)'

# Caddy maintains HTTPS certificates and runs as a separate system service.
apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o /tmp/tracker-caddy-key.asc
gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg /tmp/tracker-caddy-key.asc
curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
apt-get update
apt-get install -y caddy

if ! id tracker >/dev/null 2>&1; then
  useradd --system --home-dir /var/lib/tracker --shell /usr/sbin/nologin tracker
fi
install -d -m 755 /opt/tracker/app /opt/tracker/web /etc/tracker
install -d -m 700 -o tracker -g tracker /var/lib/tracker /var/lib/tracker/backups
cp -R "$release/server" "$release/src" /opt/tracker/app/
cp -R "$release/web/." /opt/tracker/web/
install -m 644 "$release/deploy/backup.mjs" /opt/tracker/backup.mjs
chown -R root:root /opt/tracker
chmod -R go-w /opt/tracker
if [[ ! -f /etc/tracker/api.env ]]; then
  cat > /etc/tracker/api.env <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=3001
COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite
COMPETITIVE_ORIGINS=https://$hostname,http://localhost:8081,http://127.0.0.1:8081
EOF
  chmod 600 /etc/tracker/api.env
fi

cat > /etc/systemd/system/tracker-api.service <<'EOF'
[Unit]
Description=Tracker competitive API
After=network.target
StartLimitIntervalSec=60
StartLimitBurst=10

[Service]
Type=simple
User=tracker
Group=tracker
WorkingDirectory=/var/lib/tracker
EnvironmentFile=/etc/tracker/api.env
ExecStart=/usr/bin/node /opt/tracker/app/server/index.js
Restart=always
RestartSec=5
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/tracker

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/systemd/system/tracker-backup.service <<'EOF'
[Unit]
Description=Verify and back up Tracker database
After=tracker-api.service

[Service]
Type=oneshot
User=tracker
Group=tracker
ExecStart=/usr/bin/node /opt/tracker/backup.mjs
UMask=0077
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/tracker
EOF
cat > /etc/systemd/system/tracker-backup.timer <<'EOF'
[Unit]
Description=Daily Tracker database backup

[Timer]
OnCalendar=*-*-* 03:00:00 UTC
Persistent=true
RandomizedDelaySec=300

[Install]
WantedBy=timers.target
EOF
cat > /etc/caddy/Caddyfile <<EOF
$hostname {
  request_body {
    max_size 2MB
  }
  handle_path /api/* {
    reverse_proxy 127.0.0.1:3001
  }
  handle {
    root * /opt/tracker/web
    try_files {path} {path}.html {path}/index.html =404
    file_server
  }
}
EOF
caddy fmt --overwrite /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile
systemd-analyze verify /etc/systemd/system/tracker-api.service /etc/systemd/system/tracker-backup.service /etc/systemd/system/tracker-backup.timer
systemctl daemon-reload
systemctl enable --now tracker-api.service tracker-backup.timer caddy.service
systemctl restart tracker-api.service
systemctl reload caddy.service

# Preserve SSH and Oracle's existing rules; insert web rules before its REJECT.
iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 80 -j ACCEPT
iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 443 -j ACCEPT
test -d /etc/iptables
iptables-save > /etc/iptables/rules.v4
systemctl start tracker-backup.service
systemctl is-active tracker-api.service caddy.service
