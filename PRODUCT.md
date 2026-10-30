# Product behavior

## Purpose

2027 Tracker helps people plan habits, record tasks, and review their own progress. The stock chart is fictional: it has no monetary value and says nothing about a person's worth. The product is designed for ages 14–20, with no artificial upper age limit.

## Main features

- Four tabs: Home, Habits, Tracking, and Competitive.
- Habits, one-off tasks, categories, schedules, history, streaks, attributes, and shareable progress charts.
- Local-first tracking without an account or network. Native devices use SQLite; web uses IndexedDB.
- Optional accounts sync private plans, titles, and progress across devices. Conflicting snapshots require an explicit choice; a choice replaces the other snapshot, with no merge.
- Communities compare relative progress over a fixed round. Other players never receive private habit titles or plans. Competitive results are voluntary and cannot verify real-world actions.
- Developer tools on the Competitive screen create private test communities with simulated opponents, progress and instant results. Tests use the account’s community slot but never change real stock or habits.
- Export, validate, preview, import, and delete local data from Settings.

## Stock rules

- A new run starts at $100.00. The value is fictional.
- At each day's start, scheduled habits and available unfinished tasks set that day's possible rewards. Tasks may be completed before their due date.
- Easy, Medium, and Hard actions reward 5%, 12%, and 20% of the day's starting stock. Daily loss follows a balanced square-root curve: with available base reward percentage R, loss is 5 + 0.75 × max(0, R − 15 × sqrt(R / 20) − 5) percent of starting stock. Full 20%, 40%, and 60% plans net about +15%, +24.66%, and +33.24%. Rank boosts, Quit effects and competitive effects remain separate. New runs use the curve immediately; existing active runs switch at the next local midnight after opening the updated app, preserving earlier calculations and ended runs. See [daily automatic loss](docs/auto-loss.md).
- Deterministic daily movement settles at the calculated daily result. Offline time uses the same stored planning time zone. Device time is not tamper-proof.
- A run ends when its value rounds to $0.00. Later actions cannot revive it. Starting a new run is free; completed run history remains.
- Editing a plan changes only the remaining daily calculation. Completed rewards and earlier chart movement stay fixed. Correcting past actions recalculates affected history, but cannot reopen an ended run.
- The planning time zone is fixed when tracking is set up. The app does not currently support changing it; travel does not create extra days or overlapping budgets.
- Quit objectives record relapses, reset clean-day progress, and apply the selected penalty. Clean-day milestones earn the selected reward. Relapse and undo can recalculate milestones and move the target date.
- Competitive rounds last 1–30 days, allow up to 20 players, apply a 10% penalty for leaving an active round, and award a 30% bonus to tied or sole first-place finishers when at least two players remain. Active rounds finish immediately without a winner when fewer than two players remain; all community slots are released.

## Data and privacy boundaries

- Without an account, tracking data stays on the device. System-level device backups may include app data.
- Account sync sends private plans, titles, profile picture, and progress to the Tracker server. Competitive event records do not include private titles.
- Account deletion removes the server account and active snapshot. Server backups may retain deleted data for up to 30 days; offline data on other devices is not remotely erased. Users must remove those copies themselves.
- Account passwords cannot be recovered. Users should export a backup before deleting an account or replacing a conflicting snapshot.
- Web offline cold start is outside the current product scope. An installed mobile build is the offline product.

## Monetization status

Advertising and a one-time remove-ads purchase are planned release requirements. Neither is available yet. No fake purchase, ad impression, or analytics event is generated.
