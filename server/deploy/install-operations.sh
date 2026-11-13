#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]]
if [[ -x /opt/tracker-oci/bin/oci && ! -e /usr/local/bin/oci ]]; then
  ln -s /opt/tracker-oci/bin/oci /usr/local/bin/oci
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
