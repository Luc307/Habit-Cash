#!/usr/bin/env bash
set -Eeuo pipefail
phase=package
report_failure() {
  if [[ -n ${PLAYTEST_INSTALL_STATUS:-} ]]; then
    printf '{"status":"failed","phase":"%s"}\n' "$phase" > "$PLAYTEST_INSTALL_STATUS"
    chmod 644 "$PLAYTEST_INSTALL_STATUS"
  fi
}
trap report_failure ERR
if [[ ${TRACKER_INSTALL_LOCKED:-0} != 1 ]]; then
  exec 8>/run/tracker-install.lock
  flock 8
fi

hostname=${1:?Use a dedicated hostname}
release_id=${2:?Supply a release ID}
[[ $EUID -eq 0 && "$hostname" =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ &&
   "$release_id" =~ ^habit-cash-playtest-[a-zA-Z0-9._-]+$ ]]

base=/opt/tracker-playtest
release="$base/releases/$release_id"
env_file=/etc/tracker/playtest.env
site_dir=/etc/caddy/tracker-sites
site="$site_dir/playtest.caddy"
import_line="import $site_dir/*.caddy"
unit=/etc/systemd/system/tracker-playtest.service
test -f "$release/web/index.html"
test -f "$release/app/server/index.js"
node --check "$release/app/server/index.js"
grep -Fq "https://$hostname/api" "$release"/web/_expo/static/js/web/*.js
if grep -Fq "$hostname {" /etc/caddy/Caddyfile; then
  echo 'The hostname already serves another app.' >&2
  exit 1
fi

phase=service-setup
id tracker-playtest >/dev/null 2>&1 || useradd --system --home /var/lib/tracker-playtest --shell /usr/sbin/nologin tracker-playtest
install -d -m 700 -o tracker-playtest -g tracker-playtest /var/lib/tracker-playtest
install -d -m 755 "$site_dir"
dashboard_digest=$(<"$release/dashboard-digest")
[[ $dashboard_digest =~ ^[a-f0-9]{64}$ ]]
  (umask 077
    printf 'NODE_ENV=production\nHOST=127.0.0.1\nPORT=3011\nCOMPETITIVE_DB=/var/lib/tracker-playtest/competitive.sqlite\nCOMPETITIVE_ORIGINS=https://%s\nPLAYTEST_DASHBOARD_DIGEST=%s\n' \
      "$hostname" "$dashboard_digest" > "$env_file.next")
chmod 600 "$env_file.next"
mv -Tf "$env_file.next" "$env_file"
grep -Fxq "COMPETITIVE_ORIGINS=https://$hostname" "$env_file"
grep -Fxq 'COMPETITIVE_DB=/var/lib/tracker-playtest/competitive.sqlite' "$env_file"
grep -Fxq 'HOST=127.0.0.1' "$env_file"
grep -Fxq 'PORT=3011' "$env_file"

previous=$(readlink -f "$base/current" 2>/dev/null || true)
backup=$(mktemp -d)
cp /etc/caddy/Caddyfile "$backup/Caddyfile"
if [[ -f "$site" ]]; then cp -p "$site" "$backup/site"; fi
rollback() {
  result=$?
  if (( result != 0 )); then
    cp "$backup/Caddyfile" /etc/caddy/Caddyfile
    if [[ -f "$backup/site" ]]; then cp -p "$backup/site" "$site"; else rm -f "$site"; fi
    if [[ -d "$previous" ]]; then
      ln -sfn "$previous" "$base/current"
      systemctl restart tracker-playtest.service || true
    else
      systemctl disable --now tracker-playtest.service || true
      rm -f "$base/current"
    fi
    systemctl reload caddy.service || true
    echo 'Playtest deployment failed. Previous route restored.' >&2
  fi
  rm -f "$backup/Caddyfile" "$backup/site"
  rmdir "$backup"
}
trap rollback EXIT

chmod -R u=rwX,go=rX "$release"
cat > "$unit" <<EOF
[Unit]
Description=Habit Cash Playtest
After=network.target

[Service]
User=tracker-playtest
Group=tracker-playtest
EnvironmentFile=$env_file
WorkingDirectory=/var/lib/tracker-playtest
ExecStart=/usr/bin/node $base/current/app/server/index.js
Restart=on-failure
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/var/lib/tracker-playtest

[Install]
WantedBy=multi-user.target
EOF
phase=api-start
ln -sfn "$release" "$base/current.next"
mv -Tf "$base/current.next" "$base/current"
systemctl daemon-reload
systemctl enable tracker-playtest.service
systemctl restart tracker-playtest.service
phase=api-health
curl --fail --silent --retry 6 --retry-connrefused --retry-delay 1 http://127.0.0.1:3011/healthz | grep -q '"ok"'
test "$(curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3011/analytics/playtest-dashboard)" = 401

phase=proxy-config
cat > "$site" <<EOF
$hostname {
  header X-Robots-Tag "noindex, nofollow"
  @fresh {
    not path /_expo/* /assets/*
  }
  header @fresh Cache-Control "no-store"
  request_body {
    max_size 2000000
  }
  handle_path /api/* {
    reverse_proxy 127.0.0.1:3011 {
      header_up X-Forwarded-For {remote_host}
    }
  }
  handle {
    root * $base/current/web
    try_files {path} {path}.html {path}/index.html =404
    file_server
  }
}
EOF
chmod 644 "$site"
runuser -u caddy -- test -r "$site"
grep -Fxq "$import_line" /etc/caddy/Caddyfile || printf '\n%s\n' "$import_line" >> /etc/caddy/Caddyfile
caddy validate --config /etc/caddy/Caddyfile
systemctl reload caddy.service
phase=public-https
curl --fail --silent --retry 8 --retry-all-errors --retry-delay 4 --max-time 8 "https://$hostname/api/healthz" | grep -q '"ok"'
phase=public-dashboard
test "$(curl --silent --output /dev/null --write-out '%{http_code}' "https://$hostname/api/analytics/playtest-dashboard")" = 401
phase=public-pages
curl --fail --silent "https://$hostname/?source=oracle-smoke" | grep -F 'Habit Cash' >/dev/null
curl --fail --silent "https://$hostname/playtest-feedback" | grep -F 'Habit Cash' >/dev/null
curl --fail --silent "https://$hostname/oracle-release.json" | cmp - "$release/web/oracle-release.json"
echo "Verified playtest at https://$hostname"
