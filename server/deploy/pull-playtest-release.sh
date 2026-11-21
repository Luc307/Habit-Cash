#!/usr/bin/env bash
set -euo pipefail
umask 077

exec 9>"${STATE_DIRECTORY:?}/install.lock"
flock -n 9 || exit 0
export GH_TOKEN GH_PROMPT_DISABLED=1
GH_TOKEN=$(<"${CREDENTIALS_DIRECTORY:?}/github-token")
repo=${PLAYTEST_RELEASE_REPO:?}
hostname=${PLAYTEST_RELEASE_HOST:?}
[[ $repo =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ && $hostname =~ ^[a-z0-9][a-z0-9.-]+[a-z0-9]$ ]]

# A failing newer build leaves the last successful tested release in service.
run=$(gh api "repos/$repo/actions/workflows/deploy-playtest.yml/runs?branch=main&status=success&per_page=20" \
  --jq '[.workflow_runs[] | select(.event == "push" or .event == "workflow_dispatch")] | max_by(.run_number) | select(. != null) | [.id,.run_number,.run_attempt,.head_sha] | @tsv')
[[ -n $run ]] || exit 0
read -r run_id number attempt commit <<< "$run"
[[ $run_id =~ ^[0-9]+$ && $number =~ ^[0-9]+$ && $attempt =~ ^[0-9]+$ && $commit =~ ^[0-9a-f]{40}$ ]]
state="$STATE_DIRECTORY/last-success"
if [[ -f $state ]]; then
  read -r last_number last_attempt < "$state"
  if (( number < last_number || (number == last_number && attempt <= last_attempt) )); then exit 0; fi
fi
work=$(mktemp -d "$STATE_DIRECTORY/release.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
gh run download "$run_id" --repo "$repo" --name oracle-playtest-release --dir "$work"
unset GH_TOKEN
cd "$work"
sha256sum --check oracle-playtest-release.tar.gz.sha256
mkdir unpacked
tar -xzf oracle-playtest-release.tar.gz -C unpacked
node -e 'const fs=require("node:fs");const m=JSON.parse(fs.readFileSync("unpacked/web/oracle-release.json","utf8"));if(m.commit!==process.argv[1])process.exit(1)' "$commit"
release_id="habit-cash-playtest-ci-$number-$attempt-${commit:0:12}"
release="/opt/tracker-playtest/releases/$release_id"
install -d -m 755 "$release"
cp -R unpacked/app unpacked/web unpacked/deploy "$release/"
bash "$release/deploy/install-playtest.sh" "$hostname" "$release_id"
printf '%s %s\n' "$number" "$attempt" > "$state.next"
mv -T "$state.next" "$state"
