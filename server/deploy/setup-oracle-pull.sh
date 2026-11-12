#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]] || { echo 'Run this script with sudo.' >&2; exit 1; }
cd -- "$(dirname -- "$0")"

install -d -m 755 /etc/tracker /usr/local/lib/tracker
token_file=/etc/tracker/github-deploy-token
if [[ ! -s $token_file ]]; then
  read -rs -p 'GitHub token (Actions read for Luc307/Expo): ' token
  echo
  [[ -n $token ]] || exit 1
  install -m 600 /dev/null "$token_file"
  printf '%s\n' "$token" > "$token_file"
  unset token
fi
chmod 600 "$token_file"
if ! command -v gh >/dev/null; then
  apt-get update
  apt-get install -y gh
fi
install -m 755 pull-oracle-release.sh /usr/local/lib/tracker/pull-oracle-release.sh

cat > /etc/systemd/system/tracker-release.service <<'EOF'
[Unit]
Description=Install a requested Habit Cash release from GitHub
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
StateDirectory=tracker-release
StateDirectoryMode=0700
LoadCredential=github-token:/etc/tracker/github-deploy-token
ExecStart=/usr/local/lib/tracker/pull-oracle-release.sh
TimeoutStartSec=30min
EOF

cat > /etc/systemd/system/tracker-release.timer <<'EOF'
[Unit]
Description=Check GitHub for a requested Habit Cash release

[Timer]
OnBootSec=1min
OnUnitInactiveSec=2min

[Install]
WantedBy=timers.target
EOF

systemd-analyze verify /etc/systemd/system/tracker-release.{service,timer}
systemctl daemon-reload
systemctl enable --now tracker-release.timer
systemctl start tracker-release.service
