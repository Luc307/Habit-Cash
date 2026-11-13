#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]]
if [[ -x /opt/tracker-oci/bin/oci && ! -e /usr/local/bin/oci ]]; then
  ln -s /opt/tracker-oci/bin/oci /usr/local/bin/oci
fi
if systemctl cat tracker-waitlist.service >/dev/null 2>&1; then
  {
    printf '%s\n' 'COMPETITIVE_DB=/var/lib/tracker-waitlist/signups.sqlite' 'COMPETITIVE_BACKUP_DIR=/var/lib/tracker-waitlist/backups' 'COMPETITIVE_BACKUP_STATUS=/var/lib/tracker-waitlist/backups/last-success' 'BACKUP_PREFIX=waitlist'
    grep -E '^OCI_BACKUP_(NAMESPACE|BUCKET|REGION)=' /etc/tracker/api.env || true
  } > /etc/tracker/waitlist-backup.env
  chmod 600 /etc/tracker/waitlist-backup.env
  install -d -m 755 /etc/systemd/system/tracker-waitlist.service.d
  cat > /etc/systemd/system/tracker-waitlist.service.d/backup.conf <<'EOF'
[Service]
Environment=WAITLIST_BACKUP_STATUS=/var/lib/tracker-waitlist/backups/last-success
EOF
  cat > /etc/systemd/system/tracker-waitlist-backup.service <<'EOF'
[Unit]
Description=Verify and back up the Habit Cash waitlist
After=tracker-waitlist.service
[Service]
Type=oneshot
User=tracker-waitlist
DynamicUser=yes
StateDirectory=tracker-waitlist
StateDirectoryMode=0700
EnvironmentFile=/etc/tracker/waitlist-backup.env
ExecStart=/usr/bin/node /opt/tracker/current/deploy/backup.mjs
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
EOF
  cat > /etc/systemd/system/tracker-waitlist-backup.timer <<'EOF'
[Unit]
Description=Daily Habit Cash waitlist backup
[Timer]
OnCalendar=*-*-* 03:15:00 UTC
Persistent=true
RandomizedDelaySec=300
[Install]
WantedBy=timers.target
EOF
fi
systemctl daemon-reload
if grep -Eq '^OCI_ALERT_TOPIC=.+$' /etc/tracker/api.env; then
  cat > /etc/systemd/system/tracker-operations.service <<'EOF'
[Unit]
Description=Habit Cash health and moderation alerts
After=tracker-api.service
[Service]
Type=oneshot
User=tracker
Group=tracker
EnvironmentFile=/etc/tracker/api.env
ExecStart=/usr/bin/node /opt/tracker/current/deploy/check-operations.mjs
UMask=0077
NoNewPrivileges=yes
PrivateTmp=yes
ProtectSystem=strict
ProtectHome=yes
ReadWritePaths=/var/lib/tracker
EOF
  cat > /etc/systemd/system/tracker-operations.timer <<'EOF'
[Unit]
Description=Check Habit Cash operations every 15 minutes
[Timer]
OnBootSec=3min
OnUnitActiveSec=15min
[Install]
WantedBy=timers.target
EOF
  systemctl daemon-reload
  systemctl enable --now tracker-operations.timer
fi
if systemctl cat tracker-waitlist-backup.timer >/dev/null 2>&1; then
  systemctl enable --now tracker-waitlist-backup.timer
  systemctl start tracker-waitlist-backup.service
  systemctl restart tracker-waitlist.service
  curl -fsS --retry 5 --retry-connrefused --retry-delay 1 --max-time 10 http://127.0.0.1:3002/launch/healthz >/dev/null
fi
