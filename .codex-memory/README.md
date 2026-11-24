# Project memory

Read this at the start of a chat. Check Git status and recent commits before editing. Preserve in-progress work. Update this page when a durable decision changes and record any pending verification that the next chat needs. Keep credentials and personal data outside Git.

| Task | Start here |
| --- | --- |
| Screens and visuals | `src/app/` for Expo Router, `src/components/` for UI, and `DESIGN.md` for current design. The [approved redesign brief](../docs/HABIT-CASH-REDESIGN-PROMPT.md) links the selected Tick and header artwork. |
| Tracking and scoring | `PRODUCT.md`, `src/domain/`, and the matching tests. Preserve legacy saves, fixed completion rewards, and migration markers. Planning days use the saved time zone. Ranked deadlines use Berlin time. |
| Accounts and sync | `src/data/` for client storage, sync, and API calls. `server/` for the Node/SQLite API. Use account sync or backup export when moving app data between devices. |
| Production | `docs/ORACLE-RECOVERY.md` for Oracle deploys and recovery. Verify the live manifest and health endpoints after a web/API deployment. `docs/SECURITY-PRIVACY.md` covers moderation and data handling. |
| Native releases | `eas.json`, and `docs/store/`. Native builds use EAS. |

Use the README for setup and public links. Keep product rules and operating procedures in their linked references.

Habit Cash uses `habitcash.duckdns.org` on Oracle. The legacy sslip.io web address redirects to DuckDNS. Keep the legacy API available for existing EAS builds and its release manifest available for deployment checks. See [Oracle recovery](../docs/ORACLE-RECOVERY.md).

Dated tasks enter the automatic-loss budget on their due date in the saved planning time zone. Replay corrects premature contributions in older daily budgets using the saved task dates. Early completion still earns the full reward.

The first-use introduction and web preview share an autoplay cutscene, the first-habit setup and fictional check-in. Only the first real finish can save a habit. The demo completion stays in memory. See PRODUCT.md.

Completed tasks leave the task lists after their planning day and a five-minute minimum. Keep the check-in for scoring. Progress shows the stock chart below daily progress. The standalone History screen has been removed.

Compete opens an ongoing match or Community round directly after the account accepts the content rules. New players see the rules and Agree on Compete, including through direct links that skip the first-use overlay. The two mode buttons keep the other mode accessible in the same tab. Old /communities and /competitive links open the matching mode. Hold the entry emblem or press Shift+D on web to open test tools.

Browser push uses signed-in browser subscriptions and the VAPID key in the production database. Daily reminders use the account planning zone and synced check-ins. See PRODUCT.md and docs/ORACLE-RECOVERY.md.

Home motivation appears only as a five-second missed-day message. Overdue tasks lead today's flat list and show Overdue beside the type. Inline errors use red above the affected field or action.

Optional product analytics is off by default. First-use onboarding offers optional usage sharing on a separate final page after the practice check-in. Account shows data sharing, sounds, haptics and supported browser alerts inline. Use Account > Safety and privacy for backups, sync recovery, reporting, blocking, sign-out and data deletion.

The Oracle API enforces per-network and per-account route limits in memory. Quotas reset on API restart. See docs/ORACLE-RECOVERY.md for thresholds and Caddy's trusted proxy setup.

The full daily intro also plays after at least four hours away. Public Account routes consume pending intro checks so returning to the app does not replay an opening.

On web, 5 previews the full four-hour opening and 6 previews the short Tick opening. Both previews leave saved intro state alone. The first-use introduction has its own preview page.

Daily, short preview, and first-use intros fade to a brief blank screen before the app enters. Startup and foreground returns without an intro hold a blank screen for 200 ms, then stagger sections into view using CSS on web and native-driven timing on mobile. The handoff adds no intro storage write. Reduced motion reveals the app directly when there is no intro.

Progress celebrations use src/domain/progress-celebration.ts and the device-only celebrationDay claim, at most once per planning day. Web preview shortcuts: Shift+C for Perfect day and Shift+Q for Quit milestone after setup and the opening. Previews never change progress or consume the daily claim.

Perfect day lasts 2.9 seconds with its original entrance pace. Tick braces during the Quit chain release. The scene shows Quit complete, the saved objective name, and the earned reward. Shift+Q previews an existing Quit name or Smoking as sample text.

Objective checkmarks follow the saved state. Successful local habit and task completions also pulse the reward. On Home, Tick pauses above the saved row before climbing to the chart when both anchors are visible. The price, gain, chart, and goal distance settle together over 680 ms. Perfect day and stock milestones wait for the check-in cue.

Shift+Q uses the configured Quit reward or 5% for the sample objective.

The day-14 survey ends with an optional text field. The owner dashboard shows submissions under Day 14 responses.

Production and Playtest ship together through Deploy to Oracle. Verify both manifests against the workflow commit. See docs/PLAYTEST-OPERATIONS.md.

Playtest recruitment starts with source-tagged invitations. Five Reddit posts were filtered, so keep them paused and use the shortlist in docs/PLAYTEST-RECRUITING.md. Use the completed-window dashboard view and the publisher template in docs/PLAYTEST-OPERATIONS.md. Report opt-in browser installations and exclude QA activity, previews and simulations.

Objective rewards use browser animations for transform and opacity on web and the native driver on devices. Check-in confirmations are announced without adding a visible row.

Stock goals automatically equip the highest newly earned title and permanent habit boost. A new stock goal plays its own celebration after the check-in animation. Existing goals equip quietly. The stock detail screen opened from Home shows the next milestone and reward status below the chart. Account shows the equipped title.

Home, Plan, Progress, Goals and Compete use icon-only navigation with accessible names and an unread badge on Compete. The existing Expo Router navigator uses GlassSurface for available native Liquid Glass and platform fallbacks. Home leads with the live stock price, plots the displayed run's full history, and shows the next milestone and amount to go. The arrow opens stock detail. Goals supports multiple personal goals. Each keeps weekly check-ins, stock contributions and an optional manual numeric target with a custom unit. Older euro goals keep their amounts and use €. Personal goals sync privately. The API preserves the multi-goal list when an older client omits it.

Review the redesigned header, navigation, and Tick on physical devices. Check iOS Liquid Glass and VoiceOver, Android keyboard and safe areas, and travel cancellation when the app backgrounds.
