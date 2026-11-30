# Habit Cash technical reference

Habit Cash turns habit and task check-ins into movements on a fictional stock chart. Personal tracking runs without an account. An optional account adds sync and multiplayer. Browser distribution is the current release plan.

## Feature inventory

| Name | Description | Location |
| --- | --- | --- |
| First-use setup | Introduces Tick, lets the player choose a habit, schedule and reward, and rehearses a fictional check-in before saving the first real habit. | [Tour](src/components/first-use-tour.tsx), [first-use rules](src/domain/first-use-intro.ts) |
| Return opening | Opens Home after more than three minutes away and plays Tick’s short, skippable return scene. | [Return scene](src/components/session-intro.tsx), [opening rules](src/domain/daily-intro.ts) |
| Home and check-ins | Lists today’s planned habits, due tasks and overdue tasks. A saved check-in updates stock and may trigger Tick’s celebration. | [Home](src/app/(tabs)/index.tsx), [objective rows](src/components/action-card.tsx), [check-in scene](src/components/tick-check-in.tsx) |
| Planning calendar | Uses the saved planning time zone. Supports scheduled habits, today's and yesterday's corrections, and read-only older history. | [Calendar](src/domain/calendar.ts), [tracking model](src/domain/model.ts) |
| Plan and filters | Filters objectives by type and attribute. Create and edit habits, one-off tasks and Quit objectives. | [Plan](src/app/(tabs)/habits.tsx), [editor](src/components/objective-editor.tsx), [categories](src/domain/categories.ts) |
| Quit tracking | Records relapse penalties and clean-day milestones with a configured reward. | [Tracking model](src/domain/model.ts), [celebration rules](src/domain/progress-celebration.ts) |
| Stock scoring | Replays a run using planned rewards, check-ins, automatic loss, migration dates and saved effects. | [Tracking model](src/domain/model.ts), [loss formula](src/domain/auto-loss.ts), [loss graphic](assets/auto-loss.svg) |
| Ended runs | An ended run remains available in history. A new run starts from fictional $100. | [Run screen](src/app/run.tsx), [tracking model](src/domain/model.ts) |
| Progress | Shows the last seven elapsed planning days by habit, expandable history, and an interactive stock chart for the selected run. | [Progress](src/app/(tabs)/tracking.tsx), [stock chart](src/components/stock-chart.tsx) |
| Stock milestones | Home shows the distance to the next milestone. Its detail screen zooms the milestone lines and lists all permanent habit boosts and titles. | [Home stock](src/components/home-stock.tsx), [milestones screen](src/app/stock.tsx), [awards](src/domain/milestone-rewards.ts) |
| Personal goals | Links habits to user-defined goals. Supports a primary goal, weekly check-ins and stock contributions, and optional manually updated amount targets. | [Goals](src/app/(tabs)/goals.tsx), [goal detail](src/app/personal-goal-detail.tsx), [goal rules](src/domain/personal-stock-goal.ts) |
| Celebrations | Shows Perfect day, stock awards and Quit milestone scenes when they are earned, with reduced-motion handling and independent preview shortcuts. | [Coordinator](src/components/progress-celebration.tsx), [rules](src/domain/progress-celebration.ts), [preview shortcuts](README.md#app-shortcuts) |
| Local saves and backups | Stores personal data in SQLite on native and IndexedDB on web. Validates imported backups and keeps device-only preferences local. | [Native storage](src/data/storage.ts), [web storage](src/data/storage.web.ts), [backup validation](src/data/validate.ts), [backup controls](src/components/device-data-controls.tsx) |
| Optional account and sync | Signs in, syncs private progress, restores account data, and exposes profile and preferences. Offline changes upload against the last known revision. A newer account snapshot takes priority. | [Account](src/app/account.tsx), [sync client](src/data/account-sync.ts), [API accounts](server/accounts.ts) |
| Compete entry | Requests agreement to versioned content rules and opens Community or Ranked, including from supported old links. | [Compete](src/app/(tabs)/compete.tsx), [rules gate](src/components/competition-access.tsx), [mode resolution](src/domain/competition-mode.ts) |
| Community rounds | Creates invite-code lobbies and shows group standings by percentage growth, round history and results. Progress is self-reported. | [Community UI](src/components/communities.tsx), [round](src/components/community-panel.tsx), [API service](server/service.ts) |
| Ranked matches | Queues players, shows divisions and league milestones, and applies results to ratings. Qualifying objective completions require photo evidence under the active rules. | [Ranked UI](src/components/ranked-panel.tsx), [league sheet](src/components/league-journey.tsx), [Ranked API](server/ranked.ts) |
| Practice opponents | After about 22–27 minutes a solo Community lobby can start with a simulated player. Ranked first tries to match three people, then fills empty seats after about 23–27 minutes. Simulated players are labeled. Practice rounds award no Elo or stock changes. | [Community matching](server/service.ts), [Ranked matching](server/ranked.ts), [opponents](server/playtest-opponents.ts) |
| Developer simulations | In-app tests simulate opponents and evidence without writing real check-ins or rankings. | [Community tools](src/components/competitive-dev-tools.tsx), [Ranked tools](src/components/ranked-dev-tools.tsx) |
| Safety and privacy | Provides reporting, blocking, export, sync recovery, sign-out, account deletion and support. The server scopes reports and photo access to eligible accounts. | [Safety and privacy](src/app/safety-privacy.tsx), [safety API](server/safety.ts), [moderation CLI](server/moderate.ts) |
| Notifications | Supports ranked alerts and opted-in browser reminders using the saved planning zone. | [Web push](server/web-notifications.ts), [native ranked notifications](src/data/ranked-notifications.native.ts) |
| Optional analytics and feedback | Records opted-in playtest events, written feedback and a day-14 survey. The operator dashboard shows aggregate measurements and identifies release versions. | [Events](src/domain/analytics.ts), [feedback](src/app/playtest-feedback.tsx), [analytics server](server/analytics.ts), [dashboard](server/playtest-dashboard.ts) |
| Public pages and previews | Offers information and support pages, plus first-use, return and check-in scene previews. | [Public routes](src/app), [Introduction preview](src/app/introduction-preview.tsx), [return preview](src/app/intro-preview.tsx) |
| Cross-platform UI | Expo Router owns navigation. Shared components support phone safe areas, responsive width, keyboard use, reduced motion and native Liquid Glass fallbacks. | [Tabs](src/app/(tabs)/_layout.tsx), [shared UI](src/components/ui.tsx), [wave](src/components/wave-seam.tsx), [glass](src/components/glass-surface.tsx) |
| Release and recovery | One GitHub workflow exports production and Playtest from the same commit. Oracle installs the artifact and keeps separate data for each service. | [Deploy workflow](.github/workflows/deploy-oracle.yml), [validation](.github/workflows/checks.yml), [server scripts](server/deploy) |

## Visual and interaction rules

- Navy and ice blue frame the app. Use strong violet for primary actions and blue for selected backgrounds. In dark mode, use a lighter navy workspace below the wave. Keep the orange Tick and semantic error and warning colors. Theme values live in [theme.ts](src/components/theme.ts) and [app-palette.ts](src/components/app-palette.ts).
- Use flat workspace sections, compact headings and meaningful dividers. Glass belongs on controls. Policy pages use a white reading surface with underlined actions.
- Preserve keyboard operation, visible focus, readable text at increased sizes, edge clearance, and spoken control names. Reduced motion keeps routine check-ins on Home and uses still poses or short fades for celebrations.
- Confirm check-ins after local persistence. Tick uses the committed stock values. Passive chart movement, sync and failed saves leave Tick at rest.
- Review native navigation, wave motion, text entry, and photo capture on physical devices after changes to the relevant surfaces.

## Roadmap to €10,000 in gross revenue

Working target for [issue #13](https://github.com/Luc307/Habit-Cash/issues/13). Browser distribution continues while Luc evaluates partner offers. There is no paid plan or ad system today.

| When | Action | Decision |
| --- | --- | --- |
| This week | Invite 10 adults through separately tagged playtest links. Ask three people to share their screen through the first saved check-in. Check BrainSoft-Apps' existing application and ask about browser support, revenue share, distribution ownership and required store release in the next reply. | Fix any repeated first-check-in blocker. Pursue BrainSoft-Apps if its offer supports the browser strategy or justifies reopening the store decision. |
| After 14 days | Review first saved check-ins, week-two returns and written feedback. Ask returning users which specific feature would be worth paying for. Offer an optional pilot signup with a stated one-time price, without collecting money for an unavailable product. | Treat five price-aware signups as a working pilot threshold. Below that, revise the offer or audience before building checkout. |
| Paid pilot | After payment, age and launch requirements are settled, validate a small one-time browser offer with the first 20 actual purchases. Track refunds, support time and acquisition source. | At €25 per sale, 400 sales produce €10,000 gross before refunds, tax, fees or a publisher share. Set a net target separately if needed. Expand the channel that produces repeatable paid conversion. |

BrainSoft-Apps is the first partner lead. NaviStack declined free playtest promotion and invited contact after a native app has a paid tier and paying users. Revisit NaviStack if the native route is approved and meets those conditions. [BrainSoft-Apps publishing](https://brainsoft-apps.com/publishing/)

## Stock rules

- A new run starts at $100.00. The value is fictional.
- Scheduled habits and unfinished tasks that are due, overdue, or undated set the daily loss budget. Tasks completed early still earn their full reward.
- A completed task stays in the task lists until its planning day ends and five minutes have passed since it was checked. The saved completion still counts toward the score.
- Easy, Medium and Hard earn 5%, 12% and 20% of starting stock. Daily loss follows the square-root curve with a 5% minimum. Planning days start at 00:00 in the saved planning time zone. Existing 04:00 data switches at its next local midnight.
- Daily loss uses the available base reward budget `R` in percentage points. The loss percentage is `5 + 0.75 × max(0, R − 15 × sqrt(R / 20) − 5)`. See [the loss chart](assets/auto-loss.svg) for examples. Regenerate it with `node scripts/generate-auto-loss-chart.mjs`.
- First-use onboarding runs once per device. After onboarding, returning after more than three minutes away plays the “Safe Yourself!” opening and opens Home. Shorter absences keep the current screen. Public web account and support routes remain directly accessible. The opening can be skipped and uses a short fade with reduced motion.
- Gentler deterministic daily movement applies to current and historical daily-rule charts and settles at the calculated daily result. Offline time uses the same stored planning time zone. Device time is not tamper-proof.
- A run ends when its value rounds to $0.00. Later actions cannot revive it. Starting a new run is free; completed run history remains.
- Plan edits adjust remaining loss. Completed rewards stay fixed. Today and yesterday can be corrected in either direction. Older dates are read-only. Corrections recalculate affected stock and streaks, but cannot reopen an ended run.
- The planning time zone is fixed when tracking is set up. The app does not currently support changing it; travel does not create extra days or overlapping budgets.
- Quit objectives record relapses, reset clean-day progress, and apply the selected penalty. Clean-day milestones earn the selected reward. Relapse and undo can recalculate milestones and move the target date.
- Community rounds last 1–30 days, allow up to 20 players, apply a 10% penalty for leaving an active round, and scale stock changes from +30% to −10% by how many finishers each player beats or loses to, with no change for a full tie. Active rounds finish immediately without a winner when fewer than two players remain; all community slots are released.

## Ranked Competitive

- Three random players from one shared queue enter a lobby with a player table and countdown. New matches start the following calendar day at 00:00 Europe/Berlin and end at the following Berlin midnight. Each player sees dates and times in their device locale and time zone. Existing scheduled matches keep their deadlines. Matchmaking prefers similar Elo. Searches expire after 30 minutes; one match or search per account. Community participation remains independent.
- Personal habits, tasks, Quit objectives, tracking modes and stock keep their normal completion rules. New competitive rounds count positive completions only after photo evidence is uploaded. The completion must be recorded during the round; backfilled, undone and relapse records do not qualify. Each objective/date can earn credit once. Uploads use the saved completion's reward percentage and share its objective name deliberately with the two opponents. Personal stock is unchanged by competitive evidence or flags.
- Active habits and available tasks appear before completion, using the normal action-card appearance with a camera instead of a checkbox. Unchecked rows are muted; completing an objective on Home or Habits restores its category color and labels it Completed with a photo still needed. Uploading evidence for an unchecked objective completes it through the normal tracking rules. Only uploaded evidence earns competition credit, clearly labelled Counts in competition. The camera opens take-photo and upload-photo choices. Players review the selected image before uploading. Uploaded evidence replaces the camera with a thumbnail; rows retain their category color. Competition progress and leaderboard update on upload, without an approval delay or three-photo limit.
- The feed orders evidence by upload time, newest first, and ends the match details screen. Competition progress is displayed as percentages in real rounds, simulations and result history. Each post shows the player, objective, completion timestamp, upload timestamp, image and a flag counter out of two. Only the two opponents can flag. Both flags immediately remove the post's competition credit and dim it. Either opponent can remove their own flag, immediately restoring credit and visibility. Uploads close after 24 hours; flags close after the existing 12-hour review window. Elo settles once when that window ends. Older challenge matches retain their original server review rules until they finish.
- Each opponent beaten earns 15 Elo; each loss costs 15 Elo, with a floor of zero. Ties change no Elo against each other. Leaving ranks below all non-leavers; closing the app does not count as leaving. No submissions tie at zero when nobody leaves.
- Leagues start at Bronze (0), Silver (100), Gold (250), Platinum (450), and Diamond (700). Bronze through Platinum display divisions III, II and I. Diamond is the final rank. The league sheet shows divisions and recent results. Badges are cosmetic.
- Competitive shows unread match and results notices. Opening the relevant match or results clears its notice. Signed-in browser users can enable Ranked alerts and Daily reminder separately in Account. Web push works while Habit Cash is closed on supported browsers. iPhone and iPad users open Habit Cash from the Home Screen to enable alerts. The daily reminder uses the account planning zone and sends once per day per subscribed browser when a scheduled habit is still due in synced data. Registered native builds receive match push through Expo.
- Account deletion cancels unfinished matches without penalising opponents and removes submitted photos and notification tokens. Signing out unregisters that account's native notification tokens.

## Data and privacy boundaries

- Without an account, tracking data stays on the device. System-level device backups may include app data.
- Account sync sends private plans, titles, profile picture, and progress to the Habit Cash server. Competitive event records do not include private titles.
- New competitive photos and submitted objective names are private to the three participants. Legacy challenge photos may also be accessed by an assigned independent reviewer. Image metadata is removed during preparation. Exact duplicate photo bytes are rejected; edited copies can evade this check. Photos are removed seven days after the scheduled review deadline. Hashes remain for duplicate detection; server backups may retain photos for up to 30 days.
- Account deletion removes the server account and active snapshot. Server backups may retain deleted data for up to 30 days; offline data on other devices is not remotely erased. Users must remove those copies themselves.
- Account passwords cannot be recovered. Users should export a backup before deleting an account or replacing a conflicting snapshot.
- Web offline cold start is outside the current product scope. An installed mobile build is the offline product.

## Oracle recovery

### Production layout

- Web: `https://habitcash.duckdns.org`
- API: `https://habitcash.duckdns.org/api`
- Legacy API: `https://tracker.130-61-72-172.sslip.io/api`
- Oracle VM: Ubuntu 24.04 ARM64, Node.js 24, Caddy, systemd, and SQLite.
- The API is private on `127.0.0.1:3001`. Caddy serves the web export and forwards `/api/*` over HTTPS.
- Database: `/var/lib/tracker/competitive.sqlite`. Local verified snapshots: `/var/lib/tracker/backups` (seven most recent).
- Releases are immutable under `/opt/tracker/releases/`; `/opt/tracker/current` selects the active release. The previous release is retained for rollback.

### Native release endpoint

Use `https://tracker.130-61-72-172.sslip.io/api` for signed release candidates. The EAS preview and production profiles already point there. The [privacy policy](https://habitcash.duckdns.org/privacy), [support page](https://habitcash.duckdns.org/support) and [account deletion page](https://habitcash.duckdns.org/delete-account) are publicly accessible. Native device checks and approval of the final policy text remain separate launch steps.

The free DuckDNS hostname points to Oracle at `130.61.72.172`. Caddy redirects legacy web requests to DuckDNS, preserving paths and query parameters. The legacy API and release manifest are served directly for existing builds and deployment checks. Browser sessions, device-only data and notification subscriptions are scoped to the browser address. If a user needs to export local-only data from the legacy address, revert the temporary redirect through the release workflow so they can reopen the old site in the same browser.

### Release recovery

Use the [GitHub Actions deployment instructions](AGENTS.md#deploy-web-and-api-changes) for routine releases. If the workflow succeeds and the live manifest still shows an older release after the Oracle poll, check `sudo journalctl -u tracker-release.service -n 60 --no-pager` on the VM. Check `tracker-release.timer` and the GitHub artifact download. Trigger a new workflow run to retry a release that rolled back.

For VM recovery, Oracle Cloud → Identity & Security → Bastion → `trackeradmin` provides time-limited port forwarding to the private SSH endpoint. Use the existing deployment key and known host verification. The release pull service reads its GitHub Actions token from `/etc/tracker/github-deploy-token`. Keep the file root-owned with mode `600`. If the journal reports expired or invalid credentials, replace the token with `sudoedit` and start `tracker-release.service`.

### Health and alerts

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

### Backups and restore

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



### Balanced loss curve rollout

The balanced square-root loss curve adds `daily.curveFrom` to existing rules-v4 runs. New runs activate immediately. Existing active runs activate at the next local midnight after their first initialization in the updated app. The marker is preserved in backups, private account data, personal server courses, and active community courses. No database schema migration or destructive reset is required.

Before activation, reverting the release preserves the existing daily calculations. After any run activates, use a release that understands this marker or ship a forward fix: an older release ignores it and would display the original formula for new days. Do not restore an older database just to change the formula, because that would discard actions recorded after the backup. Keep pre-deployment backups and require updated clients for consistent post-activation displays.


### Ranked matches and evidence

Ranked tables are additive and live in the existing private SQLite database, covered by the same backup and restore process. Existing Community data is unchanged. The API finalizes play, review deadlines and photo retention every 15 seconds and before authenticated reads and writes. Photos are stored privately in SQLite, never in the public web directory or account sync snapshots. Current habits matches accept one JPEG per qualifying completion rather than three challenge slots. Each image remains below the 1.5 MB encoded request limit. Legacy challenge matches retain their three-slot rule. Images expire seven days after the scheduled review deadline; duplicate hashes remain. Account deletion removes that account's evidence and votes and cancels unfinished ranked matches.

For current habits matches, only opponents set scoring flags; both flags remove credit and either reversal restores it until the review deadline. Legacy challenge matches retain independent reviews after a completed match, ten-minute claims, and cancellation for unresolved disputes after twelve hours. Safety reports and operator moderation are separate from both scoring systems; see [Moderation and retention](#moderation-and-retention). Watch cancellation rates during the pilot before expanding ranked play. Exact duplicate detection and a visible handwritten photo code are deterrents, not proof of authenticity.

The camera permission change requires a new native development/release build. A web deployment does not update an already-installed native binary. Native camera and recovery checks still require physical iOS/Android devices.

Rollback can select the previous release without deleting the additive ranked tables. The previous server does not advance ranked deadlines, so keep rollback short and use a forward fix if matches are active. Never restore an older database solely to undo this feature.


Single-queue update: startup adds a caption column to evidence without changing existing rows, and merges queued reading/practice players into the daily queue while keeping their timestamps. Existing active matches retain their challenge IDs and instructions. New evidence requires a 3–80 character caption. Rating values and league thresholds remain unchanged; divisions are presentation milestones within each existing league.


### Midnight planning day and daily intro

New data uses 00:00 in the saved planning time zone for habits, tasks, streaks, Quit milestones and daily loss budgets. Travel does not change that zone. midnightFrom: 0 enables this immediately. Existing 04:00 accounts switch at their next local midnight; prior dates retain their original calendar. The transition budget keeps earlier revision horizons and reschedules remaining loss until midnight. Older data without a dayBoundaryFrom marker keeps its midnight calendar. Both markers survive backups, account sync and server courses. New ranked matches run between Berlin midnights, including 23-hour and 25-hour daylight-saving days. Already scheduled matches keep their deadlines.

`daily.movementFrom` enables stronger irregular short-term swings on the next planning day for existing runs, immediately for new runs. The daily percentage formula stays unchanged. Both calendar and movement markers survive backups, account sync and server courses. Event sync publishes the validated plan before checking early-morning completion receipts. Use updated clients on every device; older releases do not understand these markers.

`introDay` is saved on the device before playback. First-use scenes and funding preferences are separate device-only state; see [Stock rules](#stock-rules) for the current introduction behavior. The device keeps the last close time locally. Staying open through midnight does not interrupt the user with an intro. Account downloads, sign-out and backup imports preserve the local claim; it is excluded from cloud data and upload fingerprints.

### API rate limits

The Node API applies one-minute quotas per IPv4 address or IPv6 /64, plus per-account route quotas for authenticated requests. Each network gets up to 300 total requests and 120 CORS preflights. Most read routes allow 60 requests and most write routes allow 30. Sync allows 60, ranked photo submissions allow 12, and registration and account deletion allow five. Login, registration and legacy authentication share a network quota of 15. Analytics routes share a network quota of 30. Both health endpoints allow 60 each. Unknown routes share one bucket and photo IDs share the photo route bucket.

Quota responses return HTTP 429 with Retry-After. Authentication accepts JSON bodies up to 8 KiB and allows at most four concurrent operations. When all four slots are occupied or the counter store is full, the API returns HTTP 503 with Retry-After. Counters are process-local, bounded, and reset at restart. Oracle must keep the API on loopback behind Caddy, which replaces X-Forwarded-For with the real peer address.

## Moderation and retention

### Safety operation

Users accept versioned content rules before creating/joining communities or queueing/submitting ranked evidence. Old clients receive a clear update/rules message. Reports use fixed categories, do not copy photos or private plans, and are limited to players the reporter encountered. Evidence reports require membership of the related match. Requests are idempotent; each account may make 20 reports per rolling day. Reports are private to the operator and never become scoring flags. JPEG evidence is structurally validated, bounded to 1600 pixels per dimension, stripped of application/comment metadata on the server, and hashed after preparation. Profile uploads use the same preparation with 512-pixel dimensions and a 200,000-character limit. This is not full image decoding or visual content classification. Photo abuse limits are 200 uploads per rolling day and 100 MB of active encoded photos per account, separate from legacy three-slot rules. New accounts require 12–50 password characters; existing passwords remain usable.

Blocking hides each party's photos and public profile content from the other, prevents ranked rematching and joining a community containing a blocked player, and cancels their unfinished shared ranked match without Elo penalties. Community standings remain as numbers; blocks do not impose the Community leaving penalty. Already downloaded images/screenshots cannot be recalled. Unblocking does not remove a block set by the other person. Safety information, report selection, blocks and local backup/deletion controls live in Account > Safety and privacy. The screen lists only players encountered by that account and their accessible shared photos, never photo bytes or unrelated users. Contextual safety sections were removed from competition and Settings at Luc's request.

Only trusted SSH administrators can operate moderation. There is no public administrator endpoint or secret embedded in the app. Queue output contains identifiers and categories, not photo bytes or synced private plans:

```sh
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js queue
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID remove
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID suspend
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID dismiss
```

Removal clears the active photo and caption, records a removal tombstone, and cancels affected unfinished matches. Scoring flag reversals cannot restore removed material. Suspension revokes sessions/push registrations, prevents sign-in, hides the profile and all evidence, removes queue entries and cancels unfinished ranked matches. Finished scores are not retroactively reranked. Reports are removed on related account/evidence deletion; resolved reports expire after 30 days. Backups retain their normal expiry limits. Never restore old backups into production without reapplying subsequent account deletions, blocks, removals and restrictions from the incident/deletion register.

For non-child-safety content only, `export-photo REPORT_ID /PRIVATE/PATH.jpg` writes one new mode-600 review copy, refusing to overwrite files. Never use a web directory. Do not include the copy in backups, tickets, chat or email; delete it after review. Child-safety exports are refused. Legal preservation duties need specialist guidance before irreversible deletion in an actual incident.

Response procedure:

1. Check alerts and the queue at least daily. Target immediate triage for child-safety reports and credible immediate threats, within one hour when available; other reports within 24 hours. These are operator procedures, not a guaranteed staffed SLA. A single operator needs a backup person before public acquisition.
2. Block access to dangerous content/accounts promptly. Do not investigate by contacting a suspected abuser, downloading suspected child-abuse material or forwarding it. Record minimal report IDs, UTC times, action and incident category in a restricted incident register, without reproducing illegal content.
3. For immediate danger use the relevant local emergency service. For suspected illegal content, consult the relevant competent authority and qualified legal/safeguarding support for the affected countries. Establish jurisdiction-specific reporting contacts and evidence-preservation duties before launch. No universal reporting deadline or legal conclusion is claimed here.
4. Handle good-faith reports without retaliation. For malicious reporting, inspect context, dismiss unsupported reports and restrict repeat abusers if justified. Report counts do not automatically remove content or change Elo.
5. Appeals go to kleinluc09@gmail.com with report/match identifiers, never harmful images or passwords. Check the decision and record a minimal outcome; do not promise restoration of erased photos.

### Recovery and retention

App and waitlist databases require separate private backups. The shared backup program supports `competitive` and `waitlist` prefixes, verifies SQLite integrity and foreign keys, produces standalone snapshots, keeps no more than seven local snapshots and removes snapshots older than seven days. In OCI, it checks private access and disabled versioning before upload, deletes dated objects older than 30 days, and updates the success marker only after the entire configured job succeeds. Configure independent 30-day bucket lifecycle deletion as a second control; OCI lifecycle execution is best effort, not an exact erasure-at-the-second guarantee. Do not enable bucket versions, retention locks or public access without revising privacy notices and deletion procedures.

App snapshots: `/var/lib/tracker/backups`, OCI prefix `tracker/`.
Archived waitlist snapshots: `/var/lib/tracker-waitlist/backups`, OCI prefix `waitlist/`.
The waitlist service uses a protected systemd dynamic-user directory. The backup job reuses that identity and directory, rather than granting the app account access to waitlist emails.

Waitlist records now expire after 90 days. New signup requires an unchecked explicit invitation-email checkbox; the server stores notice version 2026-11-06 and signup time. Existing entries have NULL consent and must be excluded from mailings until consent is reconfirmed. Signup is not email ownership verification; verify ownership before invitations. Removal requests must clear the signup and references to its invite code. Keep a minimal deletion register outside restorable snapshots for replay after recovery. Do not put raw addresses into chat or incident logs.

Isolated recovery:

1. Download one object for each database to a protected temporary directory on the server, never over the live database. Record object name and checksum, not contents.
2. Run `node /opt/tracker/current/deploy/restore-check.mjs DOWNLOADED_APP.sqlite` and `node /opt/tracker/current/deploy/restore-check.mjs DOWNLOADED_WAITLIST.sqlite --waitlist`. The checker copies into a private temporary database, checks integrity/foreign keys/schema and, for app data, opens current migrations. Temporary copies and sidecars are removed; production is untouched.
3. If production recovery is necessary, stop the affected service, preserve the current database and sidecars privately, choose compatible application code, restore the verified copy, apply deletion/moderation changes since the snapshot, set owner/mode correctly, restart and verify health plus account isolation. Retain the previous release for code rollback. Never restore an old database merely to undo a code release.
4. Run a recovery drill after backup/retention changes and before public launch. A local restore alone does not prove OCI recovery; record off-server upload, download and both restore outputs separately.

### Alerts and incidents

`/api/healthz` checks database access, backup freshness (26 hours) and disk space (at least 512 MiB and 10% free). `/api/operations-healthz` reports only ok/degraded, returning 503 for safety reports older than 24 hours or child-safety reports older than one hour; it never exposes reports or counts. Updated repository availability workflow checks these endpoints every 15 minutes once that workflow is on the default branch. A local workflow file is not proof of remote execution or email delivery.

The optional tracker-operations timer runs every 15 minutes. With OCI_ALERT_TOPIC configured, it uses instance identity to send generic health, backup/disk and moderation alerts to a confirmed OCI email subscription. It sends a new status immediately, repeats unresolved alerts no more often than every six hours, and sends recovery. An explicit `check-operations.mjs --test` verifies publishing; Luc must confirm inbox receipt to establish delivery. Local monitoring cannot detect a completely dead VM, so retain an independent external check and confirm its failure notifications as well. Never claim alerts work solely because an HTTP endpoint is healthy.

For an incident, restrict access, preserve minimal evidence, rotate affected credentials, determine the affected data and time window, restore safely and document corrective action. Assess notification duties with qualified legal advice. GDPR may require supervisory-authority notice within 72 hours after becoming aware of a qualifying breach, and affected-user notice for high-risk breaches; not every outage is a reportable breach. Record the assessment and reasons.

### Legal and young-user launch gate

Before worldwide acquisition, Luc and qualified advisers must document:

- Applicable publisher/business/trader/registration/tax and developer-account ownership requirements, including any guardian/company arrangements; public contact and support details; owned domain.
- Country-by-country minimum age, lawful basis for each purpose, parental consent/verification where required, age assurance and child-friendly notices. An app-store rating or self-declared age is insufficient evidence of lawful processing.
- Treatment of sensitive health/addiction or other inferred habit information. Local-only tracking is available; do not assume that ordinary service consent covers GDPR special-category data or that a fictional score is mental-health advice.
- DPIA screening and, if required, a completed DPIA before high-risk processing; minors, behavioural monitoring, sensitive plans and shared photos require explicit assessment.
- A processing register covering Oracle Frankfurt hosting/backups, Expo Push Service/APNs/FCM, Gmail support and network/DNS providers; processor agreements, subprocessors, international-transfer mechanism and any required transfer assessment. EU hosting alone does not settle transfers.
- Privacy policy/terms/content rules/legal notice, data retention, export/deletion ownership verification and response times, waitlist consent/ownership confirmation, breach response, escalation contacts and a substitute moderation operator. Exported private backups do not include other players' photos or the private moderation queue; access requests may need a separate verified operator response.

Primary references reviewed: [Apple UGC](https://developer.apple.com/app-store/review/guidelines/#user-generated-content), [Google UGC](https://support.google.com/googleplay/android-developer/answer/9876937), [EU child safeguards](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data/are-there-any-specific-safeguards-data-about-children_en), [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng), [OCI bucket IAM](https://docs.oracle.com/en-us/iaas/Content/Identity/Reference/objectstoragepolicyreference.htm), [OCI lifecycle](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/usinglifecyclepolicies.htm), [OCI Notifications IAM](https://docs.oracle.com/en-us/iaas/Content/Identity/Reference/notificationpolicyreference.htm), [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/).

## Playtest operations

### Releases and access

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. GitHub builds production and playtest from the same commit. Oracle installs both builds from one artifact. Confirm that the two release manifests contain that commit. The playtest keeps its own service and SQLite database across updates.

| Purpose | Link or setting |
| --- | --- |
| Test link | [Habit Cash Playtest](https://play.130-61-72-172.sslip.io/). Use separate source tags for each recruitment channel. |
| Feedback | [Playtest feedback](https://play.130-61-72-172.sslip.io/playtest-feedback). Also available in Settings. |
| Owner dashboard | [Dashboard](https://play.130-61-72-172.sslip.io/api/analytics/playtest-dashboard). Username `luc`. The initial password is stored in Luc's local application data. GitHub stores only its digest in the `PLAYTEST_DASHBOARD_DIGEST` repository variable. |
| Previews | The dashboard links to the day-14 survey and sample bot activity. The survey preview uses the real screens and discards responses. |
| Verification | [Playtest manifest](https://play.130-61-72-172.sslip.io/oracle-release.json) and [API health](https://play.130-61-72-172.sslip.io/api/healthz). |

### Run the playtest

Start with the [recruitment shortlist](#first-recruitment-wave). Check the dashboard after the first invitations to confirm participants can reach their first check-in. Written feedback is available from day one with optional sharing enabled. The survey has three questions and a final optional text field for general thoughts. It opens in the browser when a participant returns after 14 days with sharing still enabled.

#### Measure the first wave

1. Record the public post URL, source tag, first public visibility in UTC, and release commit for each channel. Confirm the public post and its tagged link in a signed-out browser. Keep a baseline of aggregate counts before sharing the new links. Keep snapshots private and omit raw feedback from them.
2. Record the first observed enrollment date and close the reporting window at a stated UTC cutoff. For final 14-day rates, use **Completed 14-day windows** and wait at least 14 days after the last enrollment included in the wave. Check **Tested versions** and record each deployed commit and deployment time. The dashboard aggregates sources and versions independently, so report mixed exposure if a release changes during the wave.
3. Limit reporting to the wave's verified source tags. Exclude internal or QA sources, known test data, simulated opponents and previews. An opt-in counts one browser installation. Browser changes or storage resets can create duplicates, and people who decline sharing are outside the measured group. Treat unexplained activity as unverified if there is evidence that it might be automated.
4. Record counts and denominators for each source using the definitions below. Keep the date of each dashboard snapshot. Early funnel reads are provisional.

| Measure | Count and denominator |
| --- | --- |
| Measured participation | Opt-in browser installations by source, with the number whose 14-day window has elapsed. Total visitors and distinct people are unavailable. |
| First successful check-in | Installations with a saved habit or task check-in in the first 14 days / measured installations with complete windows. The practice check-in is excluded. |
| Week-two return | Installations with a recorded event at least 7 days and less than 14 days after enrollment / measured installations with complete windows. Opening the app can count. |
| Last recorded step | Installations per last tracked action / measured installations with complete windows. Include installations without a tracked step. Compare intro completion, habit or task creation, and first check-in for possible friction. |
| Day-14 survey | Submitted surveys / measured installations with complete windows. Use submitted surveys as the denominator for each question. Record the response cutoff. |
| Day-one and later written feedback | Count submissions reviewed per source and build. Note that the dashboard lists the latest 100. Multiple submissions may come from one installation. |

For each candidate improvement, record the affected step, the observed count and denominator, and the feedback that supports the proposed cause. Reproduce reported bugs before fixing them. Prioritize repeated problems and confirmed blockers. Check the same measure in the next wave. Leave the reason undetermined when the only evidence is a last recorded step.

#### Publisher summary template

Fill this in after the cohort matures and the numbers are verified. Keep the aggregate evidence privately available for review. Use participant quotes only with explicit permission for publisher use.

> **Habit Cash browser playtest**
>
> **Enrollment and measurement period (UTC)** [start, end, snapshot time]
>
> **Sources and versions** [verified posts, source tags, release commits and deployment dates]
>
> **Participation** [n measured opt-in browser installations, n with a complete 14-day window]
>
> **First check-in** [n/N] recorded a successful habit or task check-in within 14 days.
>
> **Week-two return** [n/N] recorded activity in week two.
>
> **Where participants stopped** [step, n/N, supporting feedback if available]
>
> **Feedback** [surveys received / eligible installations, written feedback submissions reviewed, themes]
>
> **Product response** [confirmed issue, change made or proposed, release or open item, follow-up measure]
>
> **Limits** [self-selection, opt-in browser installations as a proxy for people, repeat-device risk, source and version coverage, survey response bias]
>
> **Evidence and permissions** [date of private aggregate snapshot, release manifest references, quote permission status]

### First recruitment wave

Start with Betabound and a small group of adults who have agreed to receive a personal invitation. Keep one source tag per channel and record the first confirmed public URL and UTC time for any public listing. No recruitment listing is confirmed public for this wave.

#### Betabound

**Status (2026-11-21)** Submitted once. The form confirmed receipt. Editorial review is pending. A signed-out search showed no public listing.

The announcement is free and reviewed. Betabound asks for a working beta and an entry page that explains how to join and send feedback. The current entry uses “Playtest” in the signup dialog. Betabound's FAQ asks for an explicit beta label, so ask whether they accept that wording if the reviewer flags it. Use Luc's approved contact address for editorial follow-up. [Announcement form](https://betabound.com/announce/) · [Developer FAQ](https://betabound.com/product-developer-faq/)

**Product** Habit Cash

**Form choices** Web · Personal/Home · Open · Now

**Brief description** Check off a real habit and watch it move a fictional stock chart in this free, 14-day browser beta.

**Beta URL** https://play.130-61-72-172.sslip.io/?source=betabound

**Tester requirements** Adults 18+ with a mobile or desktop browser. Try one everyday routine at your own pace for up to 14 days.

> Habit Cash makes a routine visible on a fictional stock chart. Pick one habit you already want to do and try logging it for up to 14 days. We’re looking for adults 18+ who can tell us what was confusing at the first check-in and what made them come back or stop. The free beta runs in your browser. Personal tracking needs no account. Activity sharing is optional. If you opt in, you can [send feedback from day one](https://play.130-61-72-172.sslip.io/playtest-feedback?source=betabound) and answer a short survey when you return after day 14.

#### Personal invitations

Use for a small first group of adults who welcome a beta invitation. Keep this source distinct from public listings.

> I’m testing Habit Cash, a browser app where checking off a habit moves a fictional stock chart. If you’re 18+ and have one routine you want to try, could you use it for up to 14 days? I’d love to hear what feels easy or where you lose interest. It’s free and personal tracking needs no account. Sharing activity is optional. [Try the beta](https://play.130-61-72-172.sslip.io/?source=direct-invite) · [Send feedback](https://play.130-61-72-172.sslip.io/playtest-feedback?source=direct-invite)

#### Peerlist Launchpad

Reserve for a later wave. Peerlist invites project owners to get early users and feedback. Publishing requires a verified owner profile and the Monday launch window. Keep this cohort identifiable because the audience mainly consists of developers and designers. [Launchpad](https://peerlist.io/launchpad) · [Verification rule](https://peerlist.io/scroll/post/ACTHOK8Q9KRBE8GML2AMLAPBBR9689)

> I built Habit Cash to see whether a fictional stock chart makes small habits easier to follow. I’m running a free, 14-day browser beta for adults 18+. Try logging one real habit and tell me whether the chart is clear after the first check-in. Personal tracking needs no account. Activity sharing is optional. [Try Habit Cash](https://play.130-61-72-172.sslip.io/?source=peerlist-launchpad) · [Send feedback](https://play.130-61-72-172.sslip.io/playtest-feedback?source=peerlist-launchpad)

### Publisher outreach and playtest promotion

#### BrainSoft-Apps

**Status (2026-11-27)** Submitted as a beta with the source-tagged browser demo. The form confirmed receipt and says to expect a reply within three business days. [Publishing application](https://brainsoft-apps.com/publishing/)

> I’m Luc, the developer of Habit Cash. It’s a habit tracker for iOS, Android, and the web that turns completed routines into movement on a fictional stock chart. Tick, the orange companion, makes a check-in and its result easy to follow. A free browser playtest is available. I’d like to discuss distribution and what evidence you look for in an early-stage productivity app. [Playtest](https://play.130-61-72-172.sslip.io/?source=brainsoft)

#### NaviStack

NaviStack handles growth and partnership inquiries through its general contact address. [NaviStack contact](https://navistack.app/contact)

**Status** NaviStack declined free playtest coverage. They offered to revisit a performance-based partnership when a native store app has a paid tier and paying users.

> I’m Luc, the developer of Habit Cash. It’s a browser-based habit tracker that turns completed routines into movement on a fictional stock chart. The free playtest lets people try the core experience without creating an account. Do you feature browser-based productivity apps or have an unpaid channel for sharing a playtest? [Playtest](https://play.130-61-72-172.sslip.io/?source=navistack)

#### Scrappy Startups

**Status (2026-11-27)** The free Productivity listing entered manual review. The receipt links to the planned listing. [Habit Cash listing](https://scrappystartups.com/startup/habit-cash)

**Tagline** Check off habits and watch your fictional stock chart move.

**Playtest URL** https://play.130-61-72-172.sslip.io/?source=scrappy-startups

### Reddit status

Pause Reddit for this wave. Five prior submissions were automatically filtered. Do not resubmit them or route around the filters.

- r/TestMyApp (`1y0m3kf`)
- r/SideProject (`1y0m4im`)
- r/alphaandbetausers (`1y0mbc8`)
- r/betatesters (`1y0mcej`)
- r/ProductivityHQ (`1y284oj`). The moderation request failed with “You can’t message that user.”

The earlier drafts are available in Git history. Before any later attempt, verify current rules, eligibility and placement. The old r/ProductivityApps thread is archived.
