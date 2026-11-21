# Project memory

Read this at the start of a chat. Check Git status and recent commits before editing. Preserve in-progress work. Update this page when a durable decision changes and record any pending verification that the next chat needs. Keep credentials and personal data outside Git.

| Task | Start here |
| --- | --- |
| Screens and visuals | `src/app/` for Expo Router, `src/components/` for UI, and `DESIGN.md` for design decisions. |
| Tracking and scoring | `PRODUCT.md`, `src/domain/`, and the matching tests. Preserve legacy saves, fixed completion rewards, and migration markers. Planning days use the saved time zone. Ranked deadlines use Berlin time. |
| Accounts and sync | `src/data/` for client storage, sync, and API calls. `server/` for the Node/SQLite API. Use account sync or backup export when moving app data between devices. |
| Production | Deploy through GitHub Actions as documented in `AGENTS.md`. Use `docs/ORACLE-RECOVERY.md` for recovery and `docs/SECURITY-PRIVACY.md` for moderation and data handling. |
| Native builds | `eas.json` configures EAS. Existing listing assets are in `docs/store/`. |

Use the README for setup and public links. Keep product rules and operating procedures in their linked references.

Oracle's trial ended on 19 November 2026. Keep the account on Free Tier to avoid billing. Oracle Console showed Always Free in the account widget and confirmed Frankfurt is the home region. Habit Cash runs on one Ampere A1 VM with 1 OCPU, 6 GB RAM and a 50 GB Always Free boot volume. The private backup bucket used 58.52 MiB of the 20 GiB free allowance and contained production SQLite snapshots uploaded after trial expiry. Production and playtest health checks both passed after expiry.

Habit Cash is website-only for distribution. Luc cannot release it on the Apple App Store or Google Play. Evaluate publisher and growth partnerships for the browser version.

The first-use introduction and web preview share an autoplay cutscene, the first-habit setup and fictional check-in. Only the first real finish can save a habit. The demo completion stays in memory. See PRODUCT.md.

Completed tasks leave the task lists after their planning day and a five-minute minimum. Keep the check-in for scoring and History.

Community and Competitive tabs are fixed-height entry screens. Open round or match details to see longer content. Hold the center icon or press Shift+D on web to open test tools. README lists the app shortcuts.

The 14-day web playtest uses a dedicated Oracle host name, service and SQLite database. Luc chose the 15 Reddit communities in the [recruiting kit](../docs/PLAYTEST-RECRUITING.md). The stable playtest URL follows checked updates pushed to main through deploy-playtest.yml and its separate Oracle release timer. Written feedback is available at /playtest-feedback and appears with source and build in the private analytics dashboard. Use [playtest operations](../docs/PLAYTEST-OPERATIONS.md). The existing GitHub deploy workflow has a playtest target for initial provisioning. This implementation remains local and needs publication to main plus live smoke checks. Luc accepted local completion if the live setup is unavailable.

Progress celebrations use src/domain/progress-celebration.ts and a saved device-only celebrationDay claim. At most one scene per planning day. Deployed through GitHub Actions run 44395431981 on 18 November 2026 (commit bcdb4cb, Oracle release 37). Live manifest, updated Quit bundle and API health verified. Browser visual verification is pending.

Celebration preview shortcuts on web: Shift+C for Perfect day, Shift+Q for Quit milestone. Available after setup and the opening. Previews stay in component memory and never consume celebrationDay or change progress.

Returning openings that do not qualify for the full intro reveal the app without an additional storage write. Shared entrance motion starts after the daily or first-use intro clears.

Perfect day lasts 2.9 seconds with its original entrance pace. Quit has a separate chain-release animation and shows only Quit complete plus the saved objective name. Shift+Q previews an existing Quit name or Smoking as sample text.

Objective checkmarks follow the saved state. Successful local habit and task completions also pulse the card and reward amount. Perfect day waits for the card reward.

Quit scenes show the stock gain recorded for the milestone by replay. Shift+Q uses a sample gain of five dollars. Perfect day has no tap-to-dismiss hint.

Quit scenes display the earned reward percentage. Shift+Q uses the configured Quit reward or 5% for the sample objective.

Objective rewards use browser animations for transform and opacity on web and the native driver on devices. Check-in confirmations are announced without adding a visible row.
