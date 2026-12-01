# Project memory

Read this at the start of a chat. Check Git status and recent commits before editing. Preserve in-progress work. Update this page when a durable decision changes and record any pending verification that the next chat needs. Keep credentials and personal data outside Git.

| Task | Start here |
| --- | --- |
| Screens and visuals | `src/app/` for Expo Router, `src/components/` for UI, and `TECHNICAL.md` for visual rules. |
| Tracking and scoring | `TECHNICAL.md`, `src/domain/`, and the matching tests. Preserve legacy saves, fixed completion rewards, and migration markers. Planning days use the saved time zone. Ranked deadlines use Berlin time. |
| Accounts and sync | `src/data/` for client storage, sync, and API calls. `server/` for the Node/SQLite API. Use account sync or backup export when moving app data between devices. |
| Production | `TECHNICAL.md` covers Oracle recovery, moderation and data handling. Verify both live manifests and health endpoints after a web/API deployment. |
| Native releases | `eas.json`. Native builds use EAS. |

Use the README for setup and public links. Keep product rules and operating procedures in their linked references.

Habit Cash uses `habitcash.duckdns.org` on Oracle. The legacy sslip.io web address redirects to DuckDNS. Keep the legacy API available for existing EAS builds and its release manifest available for deployment checks. See [Oracle recovery](../TECHNICAL.md#oracle-recovery).

Dated tasks enter the automatic-loss budget on their due date in the saved planning time zone. Replay corrects premature contributions in older daily budgets using the saved task dates. Early completion still earns the full reward.

The first-use introduction and web preview share an autoplay cutscene, the first-habit setup and fictional check-in. Only the first real finish can save a habit. The demo completion stays in memory. See TECHNICAL.md.

Completed tasks leave the task lists after their planning day and a five-minute minimum. Keep the check-in for scoring. Progress shows the stock chart below daily progress. The standalone History screen has been removed.

Compete opens an ongoing match or Community round directly after the account accepts the content rules. New players see the rules and Agree on Compete, including through direct links that skip the first-use overlay. The two mode buttons keep the other mode accessible in the same tab. Old /communities and /competitive links open the matching mode. Hold the entry emblem or press Shift+D on web to open test tools.

Compete keeps one screen and mode selector mounted. The no-round Community and Ranked views share emblem, heading, caption and action spacing. Only the mode content fades down and rises into place when switched. Reduced motion swaps it immediately.

Browser push uses signed-in browser subscriptions and the VAPID key in the production database. Daily reminders use the account planning zone and synced check-ins. See the Oracle recovery section in TECHNICAL.md.

Home motivation appears as a five-second missed-day message alongside Tick’s warm reaction. Overdue tasks lead today's flat list and show Overdue beside the type. Inline errors use red above the affected field or action.

Optional product analytics is off by default. First-use onboarding offers optional usage sharing on a separate final page after the practice check-in. Account shows data sharing, sounds, haptics and supported browser alerts inline. Use Account > Safety and privacy for backups, sync recovery, reporting, blocking, sign-out and data deletion.

The Oracle API enforces per-network and per-account route limits in memory. Quotas reset on API restart. See TECHNICAL.md for thresholds and Caddy's trusted proxy setup.

After first-use onboarding, a return after more than three minutes away plays “Safe Yourself!” and opens Home. Shorter absences keep the current route. Public web routes bypass the return opening.

On web, 5 and /intro-preview preview Tick’s return hop. The latter also replays the saved check-in scene with sample stock. /introduction-preview replays his first-use checkmark catch, chart climb, and practice check-in. The previews leave progress alone.

The return opening and route transitions share one wave canvas and phase. Home and the other routes use their measured header heights and scroll offsets. Reduced motion keeps the wave still. Reserve glass for controls. Cobalt marks primary actions and selections. Plan uses a tall, centered orange Create button. Compete centers its selector and opening composition. Tables and inline feedback sit directly on the workspace. Safety and privacy uses a white document surface with black text and underlined actions.

Progress celebrations use src/domain/progress-celebration.ts and the device-only celebrationDay claim, at most once per planning day. Web preview shortcuts: Shift+C for Perfect day and Shift+Q for Quit milestone after setup and the opening. Previews never change progress or consume the daily claim.

Tick takes the screen after a saved Home habit or task check-in for the current planning day. The first is 2.85 seconds, repeats are 1.92 seconds, and earned stock milestones or Perfect day share a 3.9-second scene. Continue skips the scene. Reduced motion keeps routine check-ins on Home. Progress uses seven elapsed planning days and stored plans. Shift+M previews the stock milestone on web after setup. See the feature inventory in TECHNICAL.md.

Standalone Perfect day lasts 3.55 seconds. Quit shows the releasing links, saved objective name and earned reward. Shift+Q previews an existing Quit name or Smoking as sample text.

Objective checkmarks follow saved state. Successful habit and task completions pulse the reward. Home updates the chart, price, and goal distance together. Home check-in scenes show the actual before and after prices and fold in newly earned Perfect day and stock milestones.

Shift+Q uses the configured Quit reward or 5% for the sample objective.

The day-14 survey ends with an optional text field. The owner dashboard shows submissions under Day 14 responses.

Production and Playtest ship together through Deploy to Oracle. Verify both manifests against the workflow commit. See the Playtest operations section in TECHNICAL.md.

Playtest recruitment starts with source-tagged invitations. Five Reddit posts were filtered, so keep them paused and use the shortlist in TECHNICAL.md. Use the completed-window dashboard view and the publisher template in the same reference. Report opt-in browser installations and exclude QA activity, previews and simulations.

Objective rewards use browser animations for transform and opacity on web and the native driver on devices. Check-in confirmations are announced without adding a visible row.

Stock goals automatically equip the highest newly earned title and permanent habit boost. A new stock goal plays its own celebration after the check-in animation. Existing goals equip quietly. The stock detail screen opened from Home shows the next milestone and reward status with the milestone-only chart controls and full reward list. Account shows the equipped title.

Home, Plan, Progress, Goals and Compete use labeled icon navigation with accessible names and an unread badge on Compete. The existing Expo Router navigator uses GlassSurface for available native Liquid Glass and platform fallbacks. Home leads with the live stock price, plots the displayed run's full history, and shows the next milestone and amount to go. The arrow opens stock detail. Goals displays one primary goal above a list of other goals. The newest goal leads until the user picks a primary goal on its detail screen. Each detail screen shows weekly check-ins, linked habits, stock contributions, and any manual amount target. Older euro goals keep their amounts and use €. Goals can link existing habits, including archived habits, and Quit objectives. Weekly goal progress credits regular habit check-ins and earned Quit milestones. Personal goals and the primary choice sync privately and stay out of competition planning. The API preserves the multi-goal list when an older client omits it. On goal details, tap the title to rename, tap the two amount values to edit them, and toggle habit boxes to change links. Save commits the entire draft, including private notes and primary selection. Back discards the draft. The Goals list shows three clear lines with a fade below when there is more text.

Review the moving divider, Home handoff, Liquid Glass, VoiceOver, keyboard and safe areas on physical devices.

The workspace uses ice blue and navy with a deep violet primary action accent. Selected backgrounds are blue. The dark workspace uses deep navy below the brighter wave. Tick remains orange. Plan and Goals share a centered 60% Create button. Progress opens with seven days per habit and expandable history. Account and Safety and privacy confirm sign-out and account deletion through a second press on the same button. A signed-out device with a linked account offers local account removal on both screens. New Community invite codes have six uppercase letters or digits. Older codes remain valid.

Luc plans browser distribution for Habit Cash. App Store and Google Play publication are outside the current release plan. Use the source-tagged browser playtest for unpaid outreach. See [playtest recruiting](../TECHNICAL.md#first-recruitment-wave).

TECHNICAL.md consolidates the feature inventory and operating procedures. The automatic-loss graphic is generated from the shared formula into assets/auto-loss.svg.

Empty Goals centers the first-goal action. Ranked shows the rating inside the league sheet and only scrolls the landing screen when the content needs more room.

Automatic practice opponents work in production and Playtest regardless of source link. People get priority. A real Community join replaces the simulated seat before the round starts. Practice outcomes leave Elo and personal stock alone.

Routine navigation fades outgoing content down and lifts incoming content into place. Web subpages and the main tabs share a 16-point travel. Native subpages use the platform stack's fade from below. Reduced motion switches directly. The return opening keeps its own staggered reveal.

Horizontal swipes move one main tab at a time in the order Home, Plan, Progress, Goals, Compete. Home accepts a left swipe and Compete accepts a right swipe. Plan's filter row and interactive stock charts keep their own drag gestures.

Dragging between main tabs reveals the adjacent page under the finger. The wave keeps its phase and bends between the measured, scroll-adjusted header heights. A completed Home–Plan swipe rebounds at the landing height. Reduced motion keeps the finger-controlled slide and settles immediately.
