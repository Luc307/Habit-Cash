# Habit Cash playtest operations

## 1. Build and deploy

Proposed hostname: `play.130-61-72-172.sslip.io`. A future owned domain can use `play.<your-domain>` with an A record pointing at the Oracle VM. Pick the hostname before recruitment so saved browser state and links remain usable.

The existing GitHub-to-Oracle release mechanism can install the separate playtest. Once this implementation is on `main`, run:

```powershell
gh workflow run deploy-oracle.yml --ref main -f target=playtest
```

Oracle’s existing release puller receives the artifact and routes its playtest marker to the dedicated installer. The installer provisions the playtest service and enables the subsequent update timer using the existing GitHub read token. Verify the playtest’s public release manifest and private dashboard before sharing invites. The normal production deployment remains the workflow’s default target.

The installer checks the dedicated API, public feedback page, release manifest and protected dashboard. It restores the previous release and routing if those checks fail.

Production releases during the pilot must include the Caddy fragment import in the updated `server/deploy/install-ubuntu.sh`. Older release installers rewrite Caddy’s configuration and can remove the playtest route.

| Setting | Location |
| --- | --- |
| Public invite | `https://play.130-61-72-172.sslip.io/?source=reddit-sideproject`. Use one short lowercase source per post. The browser keeps the first source and sends it when the visitor opts in. |
| Owner dashboard | `/api/analytics/playtest-dashboard` on the playtest hostname. Sign in as `luc` using `PLAYTEST_DASHBOARD_PASSWORD` in the root-only Oracle file `/etc/tracker/playtest.env`. Read it in an authorized SSH terminal and keep it in your password manager. |
| Pilot build | `/opt/tracker-playtest/current` on Oracle. Every successful `deploy-playtest.yml` build on `main` becomes eligible for automatic deployment. Browser visits load the latest installed build. Reload an already open app to use a new build. |
| Pilot data and API | `/var/lib/tracker-playtest/competitive.sqlite` and `tracker-playtest.service` on port 3011. Browser storage and cookies belong to the separate hostname. Use test-only accounts. |
| Survey | `src/domain/playtest.ts`. It opens on a returning visit 14 days after analytics consent and offers three questions. A participant can continue without sharing or dismiss the survey. |
| Immediate feedback | `/playtest-feedback` on the playtest hostname, also linked in Settings. With optional sharing enabled, participants choose an area, describe the experience and write 10–2000 characters. Their invite source and tested version accompany the feedback. The form can be used from day one. |
| Simulated opponents | `server/service.ts` and `server/ranked.ts`. A solo community gets one around minutes 22–27. The creator starts the round. An eligible ranked queue gets enough opponents around minutes 23–27 to fill three seats. Compatible people are preferred. Simulated scores vary and have no evidence photos, rating changes or personal stock effects. |
| Consent withdrawal | Settings, then **Stop sharing and remove analytics**. On successful withdrawal, the installation, source, events and survey are deleted from active storage. |

## 2. Two launch checks

1. **Local.** Run lint, typecheck, tests and a separate web export. The automated playtest tests cover source attribution, the day-14 gate, survey retries, withdrawal, dashboard access and delayed simulated opponents.
2. **Live.** Before sharing links, open production and the playtest in separate browser profiles. Test an attributed opt-in, no-consent path, a real check-in, written feedback, and the rankings and lobby with test accounts. Match the corresponding source, feedback and tested version in the owner dashboard. Check that the playtest owner credentials work only on the playtest and that a logged-out request gets 401. Confirm production never shows the playtest consent screen or report. Withdraw the smoke installation in Settings.

Use the [15 Reddit drafts](PLAYTEST-RECRUITING.md) after both checks pass. Each draft is complete with its own source and feedback links. A screenshot is optional.

## Automatic updates

`Update Playtest on Oracle` runs on every push to `main` and supports manual dispatch. It reuses the existing checks and builds a separate playtest export with the commit as its version. The Oracle timer polls successful builds every two minutes, verifies the artifact checksum and commit, installs the release and checks the public manifest. Failed builds keep the last checked release available. Data stays in the dedicated playtest database.

The first successful playtest install sets up the updater when Oracle already has `gh` and its private GitHub read token. That token must have Actions read access to `Luc307/Habit-Cash`. If the existing token is scoped to the old repository, update its repository access in GitHub.

To install the timer separately after configuring that access, run on Oracle:

```sh
sudo bash /opt/tracker-playtest/current/deploy/setup-playtest-updates.sh play.130-61-72-172.sslip.io Luc307/Habit-Cash
sudo systemctl start tracker-playtest-release.service
sudo journalctl -u tracker-playtest-release.service -n 40 --no-pager
```

Confirm `/oracle-release.json` shows the expected commit after a successful workflow. Use `sudo systemctl disable --now tracker-playtest-release.timer` to pause automatic updates. Changes saved only in a local workspace become deployable once pushed to `main`.

The dashboard refreshes every minute and offers a pause link. It shows participant counts, steps, last activity steps, day-14 answers, feedback and per-version activity/errors. Comparing versions helps explain changes during an evolving test.

## 3. Run the test

1. **Recruit.** Start with the habit and productivity communities, then the other selected Reddit communities. Invite adults 18+ and use each community’s source link. Stagger posts and use each community’s approved format.
2. **Week one.** Check the live dashboard for consented starts, intro completion, first check-in, errors and multiplayer attempts. Log reported problems and build changes by date. Monitor the separate moderation queue for photo and safety reports using the existing [moderation operations](SECURITY-PRIVACY.md).
3. **Day 14 per participant.** The closing survey appears on their next visit. In the dashboard, open **Completed 14-day windows**. Compare source counts, first check-ins, returns and week-two activity. Use **Last recorded step** to locate the most common stopping point, and survey responses to identify what people say blocked them. Report people and percentages together.
4. **Close.** Set the recruiting cutoff before posting. Wait 14 days from the last enrollment before drawing full-window conclusions. Export only the aggregate findings you need. Stop advertising links when recruiting is closed. The regular production release remains available.

Analytics covers opted-in browser installations. A missed event or last observed step can indicate where to look. Survey and interview feedback can explain what happened.

On Oracle, inspect the playtest moderation queue with:

```sh
sudo -u tracker-playtest env COMPETITIVE_DB=/var/lib/tracker-playtest/competitive.sqlite \
  node /opt/tracker-playtest/current/app/server/moderate.js queue
```
