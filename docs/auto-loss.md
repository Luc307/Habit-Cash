# Daily automatic loss

## Calculation

At 00:00 in the saved planning timezone, freeze the starting stock and calculate rewards for scheduled habits and all available unfinished tasks. Completed actions remain in that day's budget. Tasks count before their due date because the app permits early completion.

- Easy: 5%, Medium: 12%, Hard: 20% of that day's starting stock.
- Daily loss = `max(0, available rewards − starting stock × 15%)`.
- Complete everything: +15% net growth when available rewards reach 15%.
- Below 15% in rewards: zero automatic loss; no extra reward is invented.
- Quit rewards/penalties and competition effects stay separate.

Example: starting stock **1,000**, rewards **300**, automatic loss **150**. Complete everything: **1,150**. Complete nothing: **850**.

## Changes during the day

Adding an available action or changing an unfinished reward updates only the remaining loss. Deleting an unfinished action reverses its contribution. Earlier chart movements never change because of these edits. Completed reward amounts remain fixed, including after editing or deleting their action. Undo removes the completion reward.

Example: add a **50** reward at noon. Total rewards become **350**, total loss becomes **200**. Completing everything still ends at **1,150**. If deleting an unfinished action reduces the target below loss already applied, the remaining movement returns the difference by midnight.

## Movement and persistence

Deterministic irregular rises and falls are sampled every ten minutes and interpolated between samples. Each daily segment settles exactly to its target; visual fluctuations add no daily gain or loss. Reopening, offline catch-up and other devices reproduce the same movements. Local calendar boundaries handle 23-hour and 25-hour days.

Daily baselines and budget revisions persist in local storage, backups and private account sync. Competitive uses the same private plan while retaining server completion receipts, effects and fixed round baselines. Other players never receive task titles or private plans.

## Existing runs and limits

Active runs switch prospectively when opened. Their first budget starts at the upgrade time and current stock; new runs likewise start immediately. Later budgets start at midnight. Previous calculations and ended runs remain intact.

The existing zero-stock rule remains: reaching zero ends the run, and later rewards cannot revive it. A very large unfinished reward budget can exhaust the stock before midnight. The +15% target assumes the run remains active. Native installed clients require an updated build; the Oracle deployment updates web and API.
