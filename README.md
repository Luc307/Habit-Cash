# Habit Cash

Track habits, tasks, and goals. Watch your fictional stock grow and join optional group or ranked rounds.

## Website

| Page | What it’s for |
| --- | --- |
| [Home](https://habitcash.duckdns.org/) | Daily plan and stock overview |
| [Plan](https://habitcash.duckdns.org/habits) | Habits, tasks, and Quit objectives |
| [Progress](https://habitcash.duckdns.org/tracking) | History and charts |
| [Goals](https://habitcash.duckdns.org/goals) | Personal goals and linked habits |
| [Compete](https://habitcash.duckdns.org/compete) | Private Community rounds and Ranked matches |
| [Introduction preview](https://habitcash.duckdns.org/introduction-preview) | Replay the first-use introduction |

## App shortcuts

| Shortcut | Action |
| --- | --- |
| `5` on web | Preview Tick’s return opening after setup. |
| `7` on desktop web | Toggle light and dark appearance for the session. |
| `Shift+C` on web | Preview the Perfect day celebration after setup and the opening finish. No progress changes. |
| `Shift+M` on web | Preview the stock milestone celebration. No progress changes. |
| `Shift+Q` on web | Preview the Quit milestone celebration. No progress changes. |
| Two taps, clicks, or web key presses during the opening | Skip the daily or quick opening. |
| Hold the center icon on Community or Competitive, or press `Shift+D` on web | Open that tab’s test tools. Competitive requires a signed-in account with ranked data loaded. |

## Run locally

Install Node.js 24, then run `npm ci`. Copy [`.env.example`](.env.example) to `.env.local`.

Run `npm run server` in one terminal and `npm run web -- --localhost` in another. For mobile development, run `npm start`. On a physical phone, set the API URL to your computer’s LAN address and start the API with `HOST=0.0.0.0`.

Run `npm run lint`, `npm run typecheck`, and `npm test` before pushing. PowerShell can use `npm.cmd`.

## Deploy

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. Once GitHub finishes, check the [live release](https://habitcash.duckdns.org/oracle-release.json) for the deployed commit.

See the [technical reference](TECHNICAL.md) for features, scoring, operations, and the roadmap.

## Automatic loss

![Automatic loss curve and a worked example for a day starting at $100](assets/auto-loss.svg)

Regenerate the graphic with `node scripts/generate-auto-loss-chart.mjs`.
