# Product behavior

## Purpose

Habit Cash helps people plan habits, record tasks, and review their own progress. The stock chart is fictional: it has no monetary value and says nothing about a person's worth. The product is designed for ages 14–20, with no artificial upper age limit.

## Main features

- Five tabs: Home for check-ins, Plan for objectives, Progress for daily progress and charts, Goals for personal goals, and Compete for Community and Ranked.
- Habits, one-off tasks, categories, schedules, history, streaks, attributes, and progress charts.
- Goals supports multiple personal goals. Each goal shows linked check-ins by planning day and by habit, plus the stock those check-ins earned this week in the run displayed on Home. Optional targets use manually entered amounts with a custom unit or no unit. Existing euro targets retain their amounts and use € as their unit. Home shows the next stock milestone and the amount left to reach it. The stock detail screen opened from Home shows stock milestones and permanent rewards below the chart.
- Local-first tracking without an account or network. Native devices use SQLite; web uses IndexedDB.
- Optional accounts sync private plans, titles, and progress across devices. The latest account snapshot takes priority when device and account revisions differ, without a version prompt. New accounts adopt device data; offline changes upload when the account revision is unchanged. Snapshots are not merged.
- Communities compare relative progress over a fixed round. Other players never receive private habit titles or plans. Community uses self-reported progress. Ranked Competitive uses shared photo challenges; photos reduce cheating opportunities but cannot verify real-world actions.
- New players agree to the content rules directly on Compete before seeing Ranked or Community. Compete opens a current round inline and lets players switch between Community and Ranked. Existing bookmarks and ranked notification links still open their mode and results.
- Community test tools create private test communities with simulated opponents, progress and instant results. Tests use the account’s community slot but never change real stock or habits.
- Account shows data sharing, sounds, haptics and supported browser alerts as settings rows. Its Safety and privacy button opens backups, sync recovery, reporting, blocking, sign-out, deletion and support. App information keeps stock rules and introduction replay.

## Stock rules

- A new run starts at $100.00. The value is fictional.
- Scheduled habits and unfinished tasks that are due, overdue, or undated set the daily loss budget. Tasks completed early still earn their full reward.
- A completed task stays in the task lists until its planning day ends and five minutes have passed since it was checked. The saved completion still counts toward the score.
- Easy, Medium and Hard earn 5%, 12% and 20% of starting stock. Daily loss follows the square-root curve with a 5% minimum. Planning days start at 00:00 in the saved planning time zone. Existing 04:00 data switches at its next local midnight.
- Daily loss uses the available base reward budget `R` in percentage points. The loss percentage is `5 + 0.75 × max(0, R − 15 × sqrt(R / 20) − 5)`. See [the loss chart](docs/auto-loss.svg) for examples. Regenerate it with `node scripts/generate-auto-loss-chart.mjs`.
- The full intro plays on the first opening per device each planning day or after at least four hours away. An interrupted full intro remains pending on that device until playback completes, including across restarts. Once local data is ready, openings without an intro hold on a blank screen for 200 ms, then bring page sections in with a staggered fade and rise. Reduced motion reveals the app directly on those openings. Reduced motion uses a shorter fade during the full intro. Two taps, clicks or key presses skip the intro directly to the app; the interactions do not need to be consecutive in time. A skipped long intro counts as completed.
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

## Monetization status

Advertising and a one-time remove-ads purchase are planned release requirements. Neither is available yet. No fake purchase, ad impression, or analytics event is generated.

Competitive Developer tools accept photo evidence locally in Test mode. Choose an available objective, then submit a photo. An unchecked test objective is completed only in the in-memory simulation. The test leaderboard, chart, objective row and feed update immediately. Test photos stay in memory on this device and disappear on reload, Finish test match, or Exit test mode; they never reach the server or change real competition credit.

Competitive Developer tools include Create test lobby and Start test round now. Test rounds replay today’s earlier completions only inside the simulation, so checked habits remain testable. Active habits completed outside the real round or not scheduled today remain visible with an explanation; they cannot earn photo credit for that round. Test mode never edits real completions or rating.

Competitive photo evidence uses a compact bottom sheet: choose camera or photo library, review the image, then use one upload action. Tap the preview to choose another photo; the close icon or backdrop dismisses the sheet. Upload failures stay visible in the sheet and preserve the selected image for retry.

First-use introduction: a silent cutscene autoplays before the setup, demonstrating how a check-in raises fictional stock. It leads into naming a habit, picking its days and choosing its stock reward. The user tries a check-in on their own draft and sees the fictional stock rise from $100. Start tracking saves the first habit and completes the tour together. The test check-in never affects actual progress. The web preview and completed-user replay are temporary. Playback respects reduced motion.

## Progress celebrations

A fresh check-in completing all scheduled habits and available tasks can show a brief Perfect day scene, provided no relapse is recorded today. Newly earned Quit clean-day milestones from the previous planning day take priority. Scenes appear at most once per device per planning day; the claim saves with progress before playback. Existing history, account downloads, backfills and tutorial completions do not trigger scenes. The device claim survives account replacement and is excluded from cloud data. Scenes wait for the opening to finish and dismiss when the app backgrounds.
