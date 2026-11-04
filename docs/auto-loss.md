# Daily automatic loss

## Purpose

Daily loss balances available action rewards. Completing a larger plan earns more net growth, with diminishing increases, instead of stopping at a fixed +15% cap. Doing nothing loses at least 5% of the day's starting stock.

![Chart explaining daily automatic loss, available rewards, and net growth](auto-loss.svg)

## Daily reward budget

- Scheduled habits and available unfinished tasks count.
- Tasks count before their due date because they can be completed early.
- Easy, Medium, and Hard actions reward 5%, 12%, and 20% of the day's starting stock.
- The calculation uses the total base reward percentage, so difficulty matters as well as the number of actions.
- Rank boosts, Quit rewards/penalties, and competitive effects stay outside this budget.
- Only completed actions pay rewards. The automatic loss applies even when actions are skipped.
- The budget uses stock at the start of the local planning day.

## Loss calculation

Let `R` be the total available base reward percentage, written in percentage points: a 60% plan uses `R = 60`.

```text
growth target = 15 × sqrt(R / 20)
extra loss = max(0, R − growth target − 5)
loss percentage = 5 + 0.75 × extra loss
automatic loss = starting stock × loss percentage / 100
```

This keeps the 5% minimum and charges 75% of the additional loss above it. The growth target shapes the curve; it is not an extra reward. No intermediate values are rounded.

| Available rewards | Automatic loss | Net result if all actions complete |
| ---: | ---: | ---: |
| 0% | 5% | −5% |
| 10% | 5% | +5% |
| 20% | 5% | +15% |
| 30% | 9.97% | +20.03% |
| 40% | 15.34% | +24.66% |
| 60% | 26.76% | +33.24% |

Values in the table are rounded for display. For a fixed 60% plan starting at $100:

- Complete everything: $100 + $60 rewards − $26.76 loss = **$133.24**.
- Complete half the available reward percentage: $100 + $30 rewards − $26.76 loss = **$103.24**.
- Complete nothing: $100 − $26.76 loss = **$73.24**.

These examples exclude rank boosts, Quit effects, and competitive effects, and assume the run stays active. Low-reward plans still earn less: completing a 10% plan nets +5% because of the 5% loss floor.

## Changes during a day

Adding an available action or changing an unfinished reward updates only the remaining loss. Deleting an unfinished action reverses its contribution. Earlier chart movements do not change. Completed reward amounts stay fixed after edits or deletion. Undo removes the completion reward. Past corrections recalculate later daily capital and task availability while preserving the recorded plan revisions and each day's applicable formula. The first budget at a run upgrade or server link keeps its recorded baseline.

## Movement and persistence

Deterministic irregular movements are sampled every ten minutes and interpolated between samples. Each daily segment settles exactly to its target. The movements do not add daily gain or loss. Reopening, offline catch-up, and updated devices reproduce the same movements. Local calendar boundaries handle 23-hour and 25-hour days.

Daily baselines, budget revisions, and the loss-curve activation timestamp persist in local storage, backups, and private account sync. Competitive rounds use the same private plan while retaining server completion receipts, effects, and fixed round baselines. Other players never receive task titles or private plans. Account uploads and server planning sync preserve an existing canonical activation date when an older client omits or changes it.

## Existing runs and rollout

New runs use the balanced square-root curve immediately. Existing active runs schedule the curve for the next local midnight when first opened in the updated app. Offline history and the current day retain the original calculation. Reopening does not move the activation date. Ended runs remain unchanged.

The activation timestamp is stored as `run.daily.curveFrom`; this is an additive extension of rules v4. Before that timestamp, daily loss still uses the historical formula `starting stock × max(5%, R − 15%)`. After activation, whole planning days use the balanced curve. Legacy runs upgrading to daily budgets keep their existing prospective upgrade behavior, then switch to the balanced curve at the next local midnight.

Use the updated web app or mobile code on every device. Older app versions can retain the new metadata but do not understand the new calculation. See [server operations](OPERATIONS.md#balanced-loss-curve-rollout) for rollback limits.

The zero-stock rule remains: reaching zero ends the run, and later rewards cannot revive it. A large unfinished reward budget can exhaust stock before midnight. Full-completion net growth assumes the run remains active.

## Regenerate the diagram

With Node.js 24, run:

```powershell
node scripts/generate-auto-loss-chart.mjs
```

The generator uses the application's `automaticLossPercent` function directly, so the SVG's curves and example amounts match the implementation.


### 04:00 day boundary and movement update

Planning days now run from 04:00 to 04:00 in the saved planning time zone. New runs use this immediately. Existing data keeps its recorded midnight history and transitions prospectively; see OPERATIONS.md for the four-hour bridge. Short-term movement combines seeded slow swings with sharper independent shocks. Reopening and offline replay reproduce the same path, while each complete day still settles to the exact percentage above. Existing runs enable the new movement on the next planning day.
