#!/usr/bin/env bash
set -euo pipefail
[[ $EUID -eq 0 ]]
hostname=${1:?Supply the playtest hostname}
repo=${2:-Luc307/Habit-Cash}
[[ $repo =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ && $hostname =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ ]]
test -s /etc/tracker/github-deploy-token
command -v gh >/dev/null
install -d -m 755 /usr/local/lib/tracker
install -m 755 "$(dirname "$0")/pull-playtest-release.sh" /usr/local/lib/tracker/pull-playtest-release.sh
cat > /etc/systemd/system/tracker-playtest-release.service <<EOF
[Unit]
Description=Update the Habit Cash playtest from checked main builds
Wants=network-online.target
After=network-online.target

[Service]
Type=oneshot
StateDirectory=tracker-playtest-release
StateDirectoryMode=0700
LoadCredential=github-token:/etc/tracker/github-deploy-token
Environment=PLAYTEST_RELEASE_REPO=$repo
Environment=PLAYTEST_RELEASE_HOST=$hostname
ExecStart=/usr/local/lib/tracker/pull-playtest-release.sh
TimeoutStartSec=10min
EOF
cat > /etc/systemd/system/tracker-playtest-release.timer <<'EOF'
[Unit]
Description=Check for Habit Cash playtest updates every two minutes

[Timer]
OnBootSec=1min
OnUnitInactiveSec=2min

[Install]
WantedBy=timers.target
EOF
systemd-analyze verify /etc/systemd/system/tracker-playtest-release.{service,timer}
systemctl daemon-reload
systemctl enable --now tracker-playtest-release.timer
