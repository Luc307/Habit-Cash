# Project memory

Read this at the start of a chat. Check Git status and recent commits before editing. Preserve in-progress work. Update this page when a durable decision changes and record any pending verification that the next chat needs. Keep credentials and personal data outside Git.

| Task | Start here |
| --- | --- |
| Screens and visuals | `src/app/` for Expo Router, `src/components/` for UI, and `DESIGN.md` for design decisions. |
| Tracking and scoring | `PRODUCT.md`, `src/domain/`, and the matching tests. Preserve legacy saves, fixed completion rewards, and migration markers. Planning days use the saved time zone. Ranked deadlines use Berlin time. |
| Accounts and sync | `src/data/` for client storage, sync, and API calls. `server/` for the Node/SQLite API. Use account sync or backup export when moving app data between devices. |
| Production | `docs/ORACLE-RECOVERY.md` for Oracle deploys and recovery. Verify the live manifest and health endpoints after a web/API deployment. `docs/SECURITY-PRIVACY.md` covers moderation and data handling. |
| Native releases | `eas.json`, and `docs/store/`. Native builds use EAS. |

Use the README for setup and public links. Keep product rules and operating procedures in their linked references.

Habit Cash uses `habitcash.duckdns.org` on Oracle. The legacy sslip.io web address redirects to DuckDNS. Keep the legacy API available for existing EAS builds and its release manifest available for deployment checks. See [Oracle recovery](../docs/ORACLE-RECOVERY.md).

Dated tasks enter the automatic-loss budget on their due date in the saved planning time zone. Replay corrects premature contributions in older daily budgets using the saved task dates. Early completion still earns the full reward.

The first-use introduction and web preview share an autoplay cutscene, the first-habit setup and fictional check-in. Only the first real finish can save a habit. The demo completion stays in memory. See PRODUCT.md.

Completed tasks leave the task lists after their planning day and a five-minute minimum. Keep the check-in for scoring and History.

Compete opens an ongoing match or Community round directly. The two mode buttons keep the other mode accessible in the same tab. Old /communities and /competitive links open the matching mode. Hold the entry emblem or press Shift+D on web to open test tools.

Browser push uses signed-in browser subscriptions and the VAPID key in the production database. Daily reminders use the account planning zone and synced check-ins. See PRODUCT.md and docs/ORACLE-RECOVERY.md.

Home motivation appears only as a five-second missed-day message. Overdue tasks lead today's list with red badges beside the name and type, vertically centered within the card. Inline errors use red above the affected field or action.

Optional product analytics is off by default. First-use onboarding offers optional usage sharing on a separate final page after the practice check-in. Use Account > Safety and privacy to manage sharing, backups, sync recovery, data deletion, reporting and blocking.

The Oracle API enforces per-network and per-account route limits in memory. Quotas reset on API restart. See docs/ORACLE-RECOVERY.md for thresholds and Caddy's trusted proxy setup.

The full daily intro also plays after at least four hours away. Public Account routes consume pending intro checks so returning to the app does not replay an opening.

On web, 5 previews the full four-hour opening and 6 previews the original short opening. Both previews leave saved intro state alone. The first-use introduction has its own preview page.

Daily, short preview, and first-use intros fade to a brief blank screen before the app enters. Startup and foreground returns without an intro hold a blank screen for 200 ms, then stagger sections into view using CSS on web and native-driven timing on mobile. The handoff adds no intro storage write. Reduced motion reveals the app directly when there is no intro.

Progress celebrations use src/domain/progress-celebration.ts and the device-only celebrationDay claim, at most once per planning day. Web preview shortcuts: Shift+C for Perfect day and Shift+Q for Quit milestone after setup and the opening. Previews never change progress or consume the daily claim.

Perfect day lasts 2.9 seconds with its original entrance pace. Quit has a separate chain-release animation and shows only Quit complete plus the saved objective name. Shift+Q previews an existing Quit name or Smoking as sample text.

Objective checkmarks follow the saved state. Successful local habit and task completions also pulse the card and reward amount. Perfect day waits for the card reward.

Quit scenes display the earned reward percentage. Shift+Q uses the configured Quit reward or 5% for the sample objective.

The day-14 survey ends with an optional text field. The owner dashboard shows submissions under Day 14 responses.

Production and Playtest ship together through Deploy to Oracle. Verify both manifests against the workflow commit. See docs/PLAYTEST-OPERATIONS.md.

Playtest recruitment starts with source-tagged invitations. Five Reddit posts were filtered, so keep them paused and use the shortlist in docs/PLAYTEST-RECRUITING.md. Use the completed-window dashboard view and the publisher template in docs/PLAYTEST-OPERATIONS.md. Report opt-in browser installations and exclude QA activity, previews and simulations.

Objective rewards use browser animations for transform and opacity on web and the native driver on devices. Check-in confirmations are announced without adding a visible row.

Stock goals automatically equip the highest newly earned title and permanent habit boost. A new stock goal plays its own celebration after the check-in animation. Existing goals equip quietly. Goals shows the next milestone and reward status. Account shows the equipped title.

The five tabs are Home, Plan, Progress, Goals and Compete. The compact stock chart links to Progress and credits the latest positive check-in. Goals keeps one personal goal with linked habits, weekly check-ins and optional manually recorded euro progress. Personal goals sync with the account and stay out of competition planning.

## Laptop handoff (2026-11-23)

Start from codex/laptop-handoff. It is based on the deployed five-tab main commit f62b1bf and includes the desktop recruitment and playtest measurement notes. Use the README's local setup with Node.js 24. Copy .env.example to .env.local so the dev app talks to its own API. GitHub sign-in as Luc307 gives access to the private repository and its deployment workflow.

Saved branches under codex/laptop-backup/ preserve the original desktop edits (desktop), the in-progress playtest and competition layout work (playtest and competition-layout), the personal stock goal commit (personal-stock-goal), the GitHub Desktop stash commit (desktop-stash), and three older checkouts (older-pencil, older-rewards, older-design). These branches are recovery points. Inspect their changes before integrating them into current main.

Desktop credentials, local database files, and browser storage stay on the desktop. Local testing on the laptop starts with a fresh database. The live playtest dashboard uses its existing owner credential.
