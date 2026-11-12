#!/usr/bin/env bash
set -euo pipefail
umask 077

export GH_TOKEN
GH_TOKEN=$(<"${CREDENTIALS_DIRECTORY:?}/github-token")
[[ -n $GH_TOKEN ]]
export GH_PROMPT_DISABLED=1
repo=Luc307/Expo
state="${STATE_DIRECTORY:?}/last-attempt"

# Only the dedicated workflow on the private repository's main branch can request a release.
run=$(gh api "repos/$repo/actions/workflows/deploy-oracle.yml/runs?branch=main&event=workflow_dispatch&status=success&per_page=1" \
  --jq '.workflow_runs[0] | select(. != null) | [.id, .run_number, .run_attempt, .head_sha] | @tsv')
[[ -n $run ]] || exit 0
read -r run_id number attempt commit <<< "$run"
[[ $run_id =~ ^[0-9]+$ && $number =~ ^[0-9]+$ && $attempt =~ ^[0-9]+$ && $commit =~ ^[0-9a-f]{40}$ ]]
if [[ -f $state ]]; then
  read -r last_number last_attempt < "$state"
  if (( number < last_number || (number == last_number && attempt <= last_attempt) )); then exit 0; fi
fi

work=$(mktemp -d "$STATE_DIRECTORY/release.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
gh run download "$run_id" --repo "$repo" --name oracle-release --dir "$work"
unset GH_TOKEN
cd "$work"
sha256sum --check oracle-release.tar.gz.sha256
mkdir unpacked
tar -xzf oracle-release.tar.gz -C unpacked
test -f unpacked/deploy/install-ubuntu.sh
test -f unpacked/app/server/index.js
test -f unpacked/web/index.html

# Try each build once. A new dispatch or a rerun can retry a rolled-back release.
printf '%s %s\n' "$number" "$attempt" > "$state.next"
mv -T "$state.next" "$state"
bash unpacked/deploy/install-ubuntu.sh tracker.130-61-72-172.sslip.io "habit-cash-ci-$number-$attempt-${commit:0:12}"
