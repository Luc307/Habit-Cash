# Daily automatic loss

## Purpose

Daily loss offsets available action rewards so full plans can produce about 15% net stock growth. Doing nothing always loses at least 5% of the day's starting stock.

## Daily reward budget

- Scheduled habits and available unfinished tasks count.
- Tasks count before their due date because they can be completed early.
- Easy, Medium, and Hard actions reward 5%, 12%, and 20% of the day's starting stock.
- Quit rewards and competitive effects stay outside this budget.
- The budget uses stock at the start of the local planning day.

## Loss calculation

For each day, sum available reward percentages. Automatic loss is:

```text
starting stock × max(5%, available rewards − 15%)
```

Examples:

| Available rewards | Automatic loss | Net result if all actions complete |
| ---: | ---: | ---: |
| 0% | 5% | −5% |
| 10% | 5% | +5% |
| 20% | 5% | +15% |
| 30% | 15% | +15% |

The 5% floor means low-reward days cannot reach +15% net growth. Completing a 10% plan currently nets +5%; leaving it unfinished nets −5%.

## Changes during a day

Adding an available action or changing an unfinished reward updates only the remaining loss. Deleting an unfinished action reverses its contribution. Earlier chart movements do not change. Completed reward amounts stay fixed after edits or deletion. Undo removes the completion reward.

## Movement and persistence

Deterministic irregular movements are sampled every ten minutes and interpolated between samples. Each daily segment settles exactly to its target. The movements do not add daily gain or loss. Reopening, offline catch-up, and other devices reproduce the same movements. Local calendar boundaries handle 23-hour and 25-hour days.

Daily baselines and budget revisions persist in local storage, backups, and private account sync. Competitive rounds use the same private plan while retaining server completion receipts, effects, and fixed round baselines. Other players never receive task titles or private plans.

## Existing runs and limits

Active runs switch prospectively when opened. Their first budget starts at the upgrade time and current stock; new runs likewise start immediately. Later budgets start at midnight. Previous calculations and ended runs remain intact.

The zero-stock rule remains: reaching zero ends the run, and later rewards cannot revive it. A large unfinished reward budget can exhaust stock before midnight. The +15% result assumes the run remains active.
