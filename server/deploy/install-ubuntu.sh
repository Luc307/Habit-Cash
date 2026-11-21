#!/usr/bin/env bash
# Install one immutable release on Ubuntu 24.04. Run as root.
set -euo pipefail
if [[ $EUID -ne 0 ]]; then echo 'Run this script with sudo.' >&2; exit 1; fi
exec 9>/run/tracker-install.lock
flock 9

hostname=${1:?Pass the public app hostname.}
release_id=${2:-$(basename "$(cd -- "$(dirname -- "$0")/.." && pwd)")}
if [[ ! $hostname =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ || ! $release_id =~ ^[a-zA-Z0-9._-]+$ ]]; then
  echo 'Invalid hostname or release ID.' >&2; exit 1
fi
site_hosts=$hostname
if [[ $hostname == tracker.130-61-72-172.sslip.io ]]; then
  site_hosts="$hostname habitcash.duckdns.org"
fi
source_release=$(cd -- "$(dirname -- "$0")/.." && pwd)
release_root=/opt/tracker/releases/$release_id
previous_release=$(readlink -f /opt/tracker/current 2>/dev/null || true)
config_backup=$(mktemp /run/tracker-caddy-backup.XXXXXX)
had_config=false
if [[ -f /etc/caddy/Caddyfile ]]; then cp /etc/caddy/Caddyfile "$config_backup"; had_config=true; fi
rollback_on_failure() {
  result=$?
  trap - EXIT
  if [[ $result -ne 0 ]]; then
    if [[ -n $previous_release && -d $previous_release ]]; then
      ln -sfn "$previous_release" /opt/tracker/current.next
      mv -Tf /opt/tracker/current.next /opt/tracker/current
      systemctl restart tracker-api.service || true
    fi
    if [[ $had_config == true ]]; then
      cp "$config_backup" /etc/caddy/Caddyfile
      systemctl reload caddy.service || true
    fi
    echo 'Install failed; previous app release and proxy configuration restored when available.' >&2
  fi
  rm -f "$config_backup"
  exit "$result"
}
trap rollback_on_failure EXIT
install -d -m 755 /opt/tracker/releases
if [[ $source_release != "$release_root" ]]; then
  install -d -m 755 "$release_root"
  cp -R "$source_release/app" "$source_release/web" "$source_release/deploy" "$release_root/"
fi
test -f "$release_root/app/server/index.js"
test -f "$release_root/web/index.html"
test -f "$release_root/deploy/backup.mjs"
test -f "$release_root/deploy/restore-check.mjs"
bash -n "$release_root/deploy/install-ubuntu.sh"
node --check "$release_root/deploy/backup.mjs"
node --check "$release_root/deploy/restore-check.mjs"
node -e 'if (Number(process.versions.node.split(".")[0]) !== 24) process.exit(1)'

if ! command -v caddy >/dev/null; then
  apt-get update
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key -o /tmp/tracker-caddy-key.asc
  gpg --batch --yes --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg /tmp/tracker-caddy-key.asc
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt -o /etc/apt/sources.list.d/caddy-stable.list
  chmod 644 /usr/share/keyrings/caddy-stable-archive-keyring.gpg /etc/apt/sources.list.d/caddy-stable.list
  apt-get update
  apt-get install -y caddy
fi

if ! id tracker >/dev/null 2>&1; then useradd --system --home-dir /var/lib/tracker --shell /usr/sbin/nologin tracker; fi
install -d -m 755 /opt/tracker /etc/tracker
install -d -m 700 -o tracker -g tracker /var/lib/tracker /var/lib/tracker/backups
chown -R root:root "$release_root"
# Downloaded releases are staged privately. Service users need to read the installed files.
chmod -R u=rwX,go=rX "$release_root"

if [[ ! -f /etc/tracker/api.env ]]; then
  cat > /etc/tracker/api.env <<EOF
NODE_ENV=production
HOST=127.0.0.1
PORT=3001
COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite
COMPETITIVE_BACKUP_DIR=/var/lib/tracker/backups
COMPETITIVE_BACKUP_STATUS=/var/lib/tracker/backups/last-success
COMPETITIVE_ORIGINS=https://$hostname,http://localhost:8081,http://127.0.0.1:8081
OCI_BACKUP_NAMESPACE=
OCI_BACKUP_BUCKET=
OCI_BACKUP_REGION=
EOF
  chmod 600 /etc/tracker/api.env
fi
for setting in COMPETITIVE_BACKUP_DIR COMPETITIVE_BACKUP_STATUS; do
  if ! grep -Eq "^$setting=.+$" /etc/tracker/api.env; then
    sed -i "/^$setting=/d" /etc/tracker/api.env
    value=/var/lib/tracker/backups
    [[ $setting != COMPETITIVE_BACKUP_STATUS ]] || value=/var/lib/tracker/backups/last-success
    printf '%s=%s\n' "$setting" "$value" >> /etc/tracker/api.env
  fi
done
for setting in OCI_BACKUP_NAMESPACE OCI_BACKUP_BUCKET OCI_BACKUP_REGION; do
  grep -q "^$setting=" /etc/tracker/api.env || printf '\n%s=\n' "$setting" >> /etc/tracker/api.env
done
origins=$(sed -n 's/^COMPETITIVE_ORIGINS=//p' /etc/tracker/api.env | tail -n 1)
origins=${origins:-http://localhost:8081,http://127.0.0.1:8081}
for site_host in $site_hosts; do
  if [[ ",$origins," != *",https://$site_host,"* ]]; then
    origins="${origins%,},https://$site_host"
  fi
done
sed -i '/^COMPETITIVE_ORIGINS=/d' /etc/tracker/api.env
printf 'COMPETITIVE_ORIGINS=%s\n' "$origins" >> /etc/tracker/api.env
chmod 600 /etc/tracker/api.env
if grep -Eq '^OCI_BACKUP_NAMESPACE=.+$' /etc/tracker/api.env && ! command -v oci >/dev/null; then
  echo 'OCI backup is configured but the OCI CLI is missing.' >&2; exit 1
fi

if [[ ! -e /opt/tracker/current ]]; then
  legacy=/opt/tracker/releases/legacy-$(date -u +%Y%m%d%H%M%S)
  if [[ -d /opt/tracker/app && ! -L /opt/tracker/app ]]; then install -d "$legacy"; mv /opt/tracker/app "$legacy/app"; fi
  if [[ -d /opt/tracker/web && ! -L /opt/tracker/web ]]; then install -d "$legacy"; mv /opt/tracker/web "$legacy/web"; fi
  if [[ -d $legacy ]]; then ln -s "$legacy" /opt/tracker/current; fi
fi

if systemctl is-active --quiet tracker-api.service && [[ -f /opt/tracker/backup.mjs ]]; then
  systemctl start tracker-backup.service
fi

ln -sfn /opt/tracker/current/app /opt/tracker/app
ln -sfn /opt/tracker/current/web /opt/tracker/web
ln -sfn /opt/tracker/current/deploy/backup.mjs /opt/tracker/backup.mjs

cat > /etc/systemd/system/tracker-api.service <<'EOF'
[Unit]
Description=Habit Cash API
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
WantedBy=timers.target
EOF
cat > /etc/systemd/system/tracker-backup.service <<'EOF'
[Unit]
Description=Verify and back up the Habit Cash database
After=tracker-api.service

[Service]
Type=oneshot
User=tracker
Group=tracker
EnvironmentFile=/etc/tracker/api.env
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
Description=Daily Habit Cash database backup

[Timer]
OnCalendar=*-*-* 03:00:00 UTC
Persistent=true
RandomizedDelaySec=300

[Install]
WantedBy=multi-user.target
EOF
cat > /etc/caddy/Caddyfile <<EOF
import /etc/caddy/tracker-sites/*.caddy

${site_hosts/ /, } {
  request_body {
    max_size 2MB
  }
  header {
    X-Content-Type-Options nosniff
    Referrer-Policy no-referrer
    X-Frame-Options DENY
    Strict-Transport-Security "max-age=31536000"
  }
  handle_path /api/* {
    reverse_proxy 127.0.0.1:3001 {
      header_up X-Forwarded-For {remote_host}
    }
  }
  handle {
    @legacy_web {
      host tracker.130-61-72-172.sslip.io
      not path /oracle-release.json
    }
    header @legacy_web Cache-Control "no-store"
    redir @legacy_web https://habitcash.duckdns.org{uri} temporary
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

previous=$(readlink -f /opt/tracker/current 2>/dev/null || true)
ln -sfn "$release_root" /opt/tracker/current.next
mv -Tf /opt/tracker/current.next /opt/tracker/current
systemctl enable --now tracker-api.service tracker-backup.timer caddy.service
systemctl restart tracker-api.service
systemctl reload caddy.service
if ! systemctl start tracker-backup.service; then
  if [[ -n $previous && -d $previous ]]; then
    ln -sfn "$previous" /opt/tracker/current.next
    mv -Tf /opt/tracker/current.next /opt/tracker/current
    systemctl restart tracker-api.service
    systemctl reload caddy.service
  fi
  echo 'Release backup failed; previous release restored when available.' >&2
  exit 1
fi
latest_backup=$(find /var/lib/tracker/backups -maxdepth 1 -type f -name 'competitive-*.sqlite' -printf '%T@ %p\n' | sort -nr | head -n 1 | cut -d' ' -f2-)
if [[ -z $latest_backup ]] || ! runuser -u tracker -- /usr/bin/node "$release_root/deploy/restore-check.mjs" "$latest_backup"; then
  if [[ -n $previous && -d $previous ]]; then
    ln -sfn "$previous" /opt/tracker/current.next
    mv -Tf /opt/tracker/current.next /opt/tracker/current
    systemctl restart tracker-api.service
    systemctl reload caddy.service
  fi
  echo 'Database restore check failed; previous release restored when available.' >&2
  exit 1
fi

healthy=false
for attempt in {1..12}; do
  if curl -fsS --max-time 5 http://127.0.0.1:3001/healthz >/dev/null; then healthy=true; break; fi
  sleep 2
done
if [[ $healthy != true ]]; then
  if [[ -n $previous && -d $previous ]]; then
    ln -sfn "$previous" /opt/tracker/current.next
    mv -Tf /opt/tracker/current.next /opt/tracker/current
    systemctl restart tracker-api.service
    systemctl reload caddy.service
  fi
  echo 'Release health check failed; previous release restored when available.' >&2
  exit 1
fi
if ! runuser -u tracker -- env TRACKER_TEST_URL=http://127.0.0.1:3001 /usr/bin/node "$release_root/deploy/smoke.mjs"; then
  if [[ -n $previous && -d $previous ]]; then
    ln -sfn "$previous" /opt/tracker/current.next
    mv -Tf /opt/tracker/current.next /opt/tracker/current
    systemctl restart tracker-api.service
    systemctl reload caddy.service
  fi
  echo 'Release smoke check failed; previous release restored when available.' >&2
  exit 1
fi

iptables -C INPUT -p tcp --dport 80 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 80 -j ACCEPT
iptables -C INPUT -p tcp --dport 443 -j ACCEPT 2>/dev/null || iptables -I INPUT 1 -p tcp --dport 443 -j ACCEPT
test -d /etc/iptables
iptables-save > /etc/iptables/rules.v4
systemctl is-active tracker-api.service caddy.service
bash "$release_root/deploy/install-operations.sh"
# Production has passed its checks. Let the playtest installer roll back its own service.
trap - EXIT
rm -f "$config_backup"
if [[ -d "$source_release/playtest-web" ]]; then
  playtest_id="habit-cash-playtest-$release_id"
  playtest_release="/opt/tracker-playtest/releases/$playtest_id"
  install -d -m 755 "$playtest_release"
  cp -R "$source_release/app" "$source_release/deploy" "$playtest_release/"
  install -d -m 755 "$playtest_release/web"
  cp -R "$source_release/playtest-web/." "$playtest_release/web/"
  install -m 600 "$source_release/playtest-dashboard-digest" "$playtest_release/dashboard-digest"
  export PLAYTEST_INSTALL_STATUS="$release_root/web/playtest-deploy-status.json"
  printf '{"status":"installing"}\n' > "$PLAYTEST_INSTALL_STATUS"
  chmod 644 "$PLAYTEST_INSTALL_STATUS"
  TRACKER_INSTALL_LOCKED=1 bash "$playtest_release/deploy/install-playtest.sh" play.130-61-72-172.sslip.io "$playtest_id"
  printf '{"status":"ok"}\n' > "$PLAYTEST_INSTALL_STATUS"
fi
echo "Installed Habit Cash release $release_id"
