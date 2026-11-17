# Habit Cash server operations

## Production layout

- Web: `https://tracker.130-61-72-172.sslip.io`
- API: `https://tracker.130-61-72-172.sslip.io/api`
- Oracle VM: Ubuntu 24.04 ARM64, Node.js 24, Caddy, systemd, and SQLite.
- The API is private on `127.0.0.1:3001`. Caddy serves the web export and forwards `/api/*` over HTTPS.
- Database: `/var/lib/tracker/competitive.sqlite`. Local verified snapshots: `/var/lib/tracker/backups` (seven most recent).
- Releases are immutable under `/opt/tracker/releases/`; `/opt/tracker/current` selects the active release. The previous release is retained for rollback.

### Signed build handoff — 9 November 2026

Use `https://tracker.130-61-72-172.sslip.io/api` for signed release candidates. The EAS preview and production profiles already point there. The [privacy policy](https://tracker.130-61-72-172.sslip.io/privacy), [support page](https://tracker.130-61-72-172.sslip.io/support) and [account deletion page](https://tracker.130-61-72-172.sslip.io/delete-account) respond over HTTPS without requiring sign-in to open the page. Native device checks and approval of the final policy text remain separate launch steps.

Luc deferred the owned domain. The existing IP-based DNS service remains a dependency of installed builds. For a future move, Luc supplies a hostname he controls and sets its DNS-only A record to `130.61.72.172`. Add the hostname to Caddy and the API's allowed web origins; keep serving the current `/api/*` directly over HTTPS. Verify both names before changing EAS URLs, public links or monitors. The current installer writes a single hostname into Caddy, so do not run it with only the new hostname.

### SSH through Oracle Bastion

Public TCP 22 is closed. The Habit Cash subnet allows SSH only from the private endpoint of `trackeradmin` in Frankfurt (`10.0.0.163/32` at cutover). Public ports 80 and 443 remain open. The VM still requires the deployment key for `ubuntu`.

1. In Oracle Cloud, open **Identity & Security → Bastion → trackeradmin**. If your public IP changed, update the Bastion's client allowlist to your current IP with `/32`. Keep the VM's public SSH rule closed.
2. Create an [SSH port forwarding session](https://docs.oracle.com/en-us/iaas/Content/Bastion/Tasks/create-session-port-forwarding.htm) to `10.0.0.183:22` for up to one hour. Use the existing deployment **public** key. If you need to display it, run `ssh-keygen -y -f "$env:USERPROFILE\.ssh\tracker-oracle-2026-11"` in PowerShell.
3. When the session is active, use **Copy SSH command**. Replace the key placeholder with your local private key path and use `-L 127.0.0.1:22022:10.0.0.183:22`. Keep strict host verification enabled. Leave the tunnel open in its own terminal during deployment.
4. In a second terminal, run `ssh -i "$env:USERPROFILE\.ssh\tracker-oracle-2026-11" -o StrictHostKeyChecking=yes tracker-oracle-bastion "sudo -n true"`. The alias is already configured in Luc's Windows SSH config. On another machine, add the following to its SSH config and verify both host keys before connecting:

   ```sshconfig
   Host tracker-oracle-bastion
       HostName 127.0.0.1
       Port 22022
       HostKeyAlias 130.61.72.172
       User ubuntu
   ```

The host key alias uses the VM's existing trusted key, even through the tunnel. If the Bastion resource is replaced, verify its new private endpoint and update the port 22 source in the Habit Cash subnet security list. For recovery, use the Oracle console to review the rules and restore access. The pre-cutover ingress rules were saved privately in Luc's Cloud Shell.

## Deploy from GitHub

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. GitHub runs the checks and packages the exact commit. Oracle checks for a successful release about every two minutes. Check [the live release manifest](https://tracker.130-61-72-172.sslip.io/oracle-release.json) for the installed commit and run number. GitHub's green check confirms the package is ready. Oracle's journal shows the install result.

### One-time VM setup

1. Create a [fine-grained GitHub token](https://github.com/settings/personal-access-tokens/new) scoped to **Luc307/Expo** with **Actions: Read-only**. Store it in your password manager and record the expiry date.
2. Open the [Bastion tunnel](#ssh-through-oracle-bastion). From the repo in PowerShell, run these commands. The installer prompts for the token without displaying it.

   ```powershell
   ssh -o StrictHostKeyChecking=yes tracker-oracle-bastion "mkdir -p ~/tracker-release-setup"
   scp -o StrictHostKeyChecking=yes server/deploy/setup-oracle-pull.sh server/deploy/pull-oracle-release.sh tracker-oracle-bastion:tracker-release-setup/
   ssh -t -o StrictHostKeyChecking=yes tracker-oracle-bastion "sudo bash ~/tracker-release-setup/setup-oracle-pull.sh"
   ```

3. Dispatch **Deploy to Oracle** on `main` and verify the live manifest. For details on the VM, run `sudo journalctl -u tracker-release.service -n 60 --no-pager`.

The VM stores the token in `/etc/tracker/github-deploy-token` with root-only access. To rotate it, replace the file contents using `sudoedit`, then run `sudo systemctl start tracker-release.service`. If an install fails and rolls back, rerun the GitHub workflow or dispatch a new release. Download errors retry automatically. If an artifact expired, dispatch again to rebuild it. Pause automatic installs with `sudo systemctl disable --now tracker-release.timer`.

## Deploy manually through Bastion

Deployment credentials stay outside Git. The default key is `%USERPROFILE%\.ssh\tracker-oracle-2026-11`; override with `TRACKER_SSH_KEY` or `-IdentityFile`. The old tracked key was revoked after replacement SSH and sudo access were verified. Its historical copies no longer grant server access. Keep the replacement readable only by your Windows account. Server host keys must already be trusted in `known_hosts`; never disable host verification.

Git includes source, assets, templates and lockfiles, never deployment credentials or runtime databases. Copy `.env.example` to `.env.local` for local settings. See [security and privacy operations](SECURITY-PRIVACY.md) for moderation, alerts, OCI recovery and remaining launch decisions.

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run server:build
npx.cmd expo export --platform web
powershell -ExecutionPolicy Bypass -File scripts/deploy-oracle.ps1 -Server tracker-oracle-bastion
```

The deploy script creates a release archive, transfers it over SSH, takes a database backup, opens a temporary restored copy, switches the active release, restarts the API, and runs API, CORS, and unauthenticated-access smoke checks. If backup, restore, smoke, or health checks fail, the previous release is restored. The app data directory and existing API environment are preserved. Pass `-Domain` and `-Server` to target a different host.

## Health and alerts

Browser alerts use a VAPID key generated once in the production SQLite database. The private key stays in SQLite and is included in the protected database backups. Restoring without the original key requires new browser subscriptions. The API checks for ranked notices and daily reminders every 15 seconds. Reminders use synced account data, with a 30-minute delivery window and one reminder per local date per browser subscription.

`GET /api/healthz` checks the API and its SQLite connection without exposing account data. GitHub Actions is configured to check the website, API and moderation health every 15 minutes and on demand. The repository owner's failure email was verified in [test run 42689565900](https://github.com/Luc307/Expo/actions/runs/42689565900). Scheduled checks are visible in the Actions tab.

The health endpoint also checks the last successful backup marker. It returns HTTP 503 when the latest local backup or configured OCI upload is older than 26 hours.

Useful server commands:

```sh
sudo systemctl status tracker-api caddy tracker-backup.timer
sudo journalctl -u tracker-api -n 50 --no-pager
sudo systemctl start tracker-backup
sudo journalctl -u tracker-backup -n 20 --no-pager
```

## Backups and restore

The daily job uses SQLite's online backup function, checks the snapshot, and retains seven local copies. If all three settings below are present, it also uploads snapshots to a private OCI Object Storage bucket using the VM's instance principal and removes uploaded snapshots older than 30 days:

```dotenv
OCI_BACKUP_NAMESPACE=
OCI_BACKUP_BUCKET=
OCI_BACKUP_REGION=
```

Install the OCI CLI on the VM, create a private bucket with versioning disabled, and grant the VM instance principal permission to manage objects in that bucket. The backup job refuses public or versioned buckets so the privacy and 30-day deletion limit hold. Keep the bucket limited to backup access. A failed OCI upload fails the backup job; the health endpoint becomes unhealthy when the last successful backup ages past 26 hours.

Each deployment creates a fresh backup and opens a temporary restored copy with the current server code before it completes. This does not replace a recovery drill using the OCI copy after the bucket is configured.

To verify a backup without touching production data:

```sh
node /opt/tracker/current/deploy/restore-check.mjs /var/lib/tracker/backups/competitive-YYYY-MM-DDTHH-MM-SS-MSSZ.sqlite
```

To restore: stop `tracker-api`; preserve the current database and its `-wal`/`-shm` sidecars; copy the chosen verified snapshot to `/var/lib/tracker/competitive.sqlite`; set owner `tracker:tracker` and mode `600`; start the API; check `/api/healthz`. Keep the old release and database copy until the restored app is confirmed.

## Local development

Requires Node.js 24 LTS. Install dependencies with `npm ci`, start the API with `npm run server`, and start Expo in a second terminal with `npm start`. Use `.env.example` as the public client URL template; keep local environment files out of Git. Never add private keys or local environment files to Git.


## Balanced loss curve rollout

The balanced square-root loss curve adds `daily.curveFrom` to existing rules-v4 runs. New runs activate immediately. Existing active runs activate at the next local midnight after their first initialization in the updated app. The marker is preserved in backups, private account data, personal server courses, and active community courses. No database schema migration or destructive reset is required.

Before activation, reverting the release preserves the existing daily calculations. After any run activates, use a release that understands this marker or ship a forward fix: an older release ignores it and would display the original formula for new days. Do not restore an older database just to change the formula, because that would discard actions recorded after the backup. Keep pre-deployment backups and require updated clients for consistent post-activation displays.


## Ranked matches and evidence

Ranked tables are additive and live in the existing private SQLite database, covered by the same backup and restore process. Existing Community data is unchanged. The API finalizes play, review deadlines and photo retention every 15 seconds and before authenticated reads and writes. Photos are stored privately in SQLite, never in the public web directory or account sync snapshots. Current habits matches accept one JPEG per qualifying completion rather than three challenge slots. Each image remains below the 1.5 MB encoded request limit. Legacy challenge matches retain their three-slot rule. Images expire seven days after the scheduled review deadline; duplicate hashes remain. Account deletion removes that account's evidence and votes and cancels unfinished ranked matches.

For current habits matches, only opponents set scoring flags; both flags remove credit and either reversal restores it until the review deadline. Legacy challenge matches retain independent reviews after a completed match, ten-minute claims, and cancellation for unresolved disputes after twelve hours. Safety reports and operator moderation are separate from both scoring systems; see SECURITY-PRIVACY.md. Watch cancellation rates during the pilot before expanding ranked play. Exact duplicate detection and a visible handwritten photo code are deterrents, not proof of authenticity.

The camera permission change requires a new native development/release build. A web deployment does not update an already-installed native binary. Native camera and recovery checks still require physical iOS/Android devices.

Rollback can select the previous release without deleting the additive ranked tables. The previous server does not advance ranked deadlines, so keep rollback short and use a forward fix if matches are active. Never restore an older database solely to undo this feature.


Single-queue update: startup adds a caption column to evidence without changing existing rows, and merges queued reading/practice players into the daily queue while keeping their timestamps. Existing active matches retain their challenge IDs and instructions. New evidence requires a 3–80 character caption. Rating values and league thresholds remain unchanged; divisions are presentation milestones within each existing league.


## Midnight planning day and daily intro

New data uses 00:00 in the saved planning time zone for habits, tasks, streaks, Quit milestones and daily loss budgets. Travel does not change that zone. midnightFrom: 0 enables this immediately. Existing 04:00 accounts switch at their next local midnight; prior dates retain their original calendar. The transition budget keeps earlier revision horizons and reschedules remaining loss until midnight. Older data without a dayBoundaryFrom marker keeps its midnight calendar. Both markers survive backups, account sync and server courses. New ranked matches run between Berlin midnights, including 23-hour and 25-hour daylight-saving days. Already scheduled matches keep their deadlines.

`daily.movementFrom` enables stronger irregular short-term swings on the next planning day for existing runs, immediately for new runs. The daily percentage formula stays unchanged. Both calendar and movement markers survive backups, account sync and server courses. Event sync publishes the validated plan before checking early-morning completion receipts. Use updated clients on every device; older releases do not understand these markers.

`introDay` is saved on the device before playback. First-use scenes and funding preferences are separate device-only state; see PRODUCT.md for the current introduction behavior. The first opening of a planning day plays the full intro. Reopening after at least four hours away also plays it. The device keeps the last close time locally. Staying open through midnight does not interrupt the user with an intro. Account downloads, sign-out and backup imports preserve the local claim; it is excluded from cloud data and upload fingerprints.

## API rate limits

The Node API applies one-minute quotas per IPv4 address or IPv6 /64, plus per-account route quotas for authenticated requests. Each network gets up to 300 total requests and 120 CORS preflights. Most read routes allow 60 requests and most write routes allow 30. Sync allows 60, ranked photo submissions allow 12, and registration and account deletion allow five. Login, registration and legacy authentication share a network quota of 15. Analytics routes share a network quota of 30. Both health endpoints allow 60 each. Unknown routes share one bucket and photo IDs share the photo route bucket.

Quota responses return HTTP 429 with Retry-After. Authentication accepts JSON bodies up to 8 KiB and allows at most four concurrent operations. When all four slots are occupied or the counter store is full, the API returns HTTP 503 with Retry-After. Counters are process-local, bounded, and reset at restart. Oracle must keep the API on loopback behind Caddy, which replaces X-Forwarded-For with the real peer address.
