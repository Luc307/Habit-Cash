# Habit Cash

Track habits, tasks, and goals. Watch your fictional stock grow and join optional group or ranked rounds.

## Website

| Page | What it’s for |
| --- | --- |
| [Home](https://tracker.130-61-72-172.sslip.io/) | Daily plan and stock overview |
| [Habits](https://tracker.130-61-72-172.sslip.io/habits) | Habits, tasks, and goals |
| [Tracking](https://tracker.130-61-72-172.sslip.io/tracking) | Progress and charts |
| [History](https://tracker.130-61-72-172.sslip.io/history) | Past activity |
| [Communities](https://tracker.130-61-72-172.sslip.io/communities) | Private group rounds |
| [Competitive](https://tracker.130-61-72-172.sslip.io/competitive) | Ranked matches |
| [Account](https://tracker.130-61-72-172.sslip.io/account) | Sign in and sync |
| [Settings](https://tracker.130-61-72-172.sslip.io/settings) | App preferences |
| [App rules](https://tracker.130-61-72-172.sslip.io/rules) | How tracking and stock work |
| [Safety and privacy](https://tracker.130-61-72-172.sslip.io/safety-privacy) | Safety and data controls |
| [Privacy policy](https://tracker.130-61-72-172.sslip.io/privacy) | App data practices |
| [Terms](https://tracker.130-61-72-172.sslip.io/terms) | Terms of use |
| [Support](https://tracker.130-61-72-172.sslip.io/support) | Help and contact |
| [Content rules](https://tracker.130-61-72-172.sslip.io/content-rules) | Reporting, blocking, and shared content |
| [Delete account](https://tracker.130-61-72-172.sslip.io/delete-account) | Account and data deletion |
| [Launch page](https://tracker.130-61-72-172.sslip.io/launch/) | Public product introduction |
| [Waitlist privacy](https://tracker.130-61-72-172.sslip.io/launch/privacy.html) | Waitlist data practices |

## Run locally

Install Node.js 24, then run `npm ci`. Copy [`.env.example`](.env.example) to `.env.local`.

Run `npm run server` in one terminal and `npm run web -- --localhost` in another. For mobile development, run `npm start`. On a physical phone, set the API URL to your computer’s LAN address and start the API with `HOST=0.0.0.0`.

Run `npm run lint`, `npm run typecheck`, and `npm test` before pushing. PowerShell can use `npm.cmd`.

## Deploy

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. Once GitHub finishes, check the [live release](https://tracker.130-61-72-172.sslip.io/oracle-release.json) for the deployed commit.

[Oracle operations](docs/OPERATIONS.md) covers recovery and the separate launch site. [Native release checklist](docs/RELEASE.md) covers EAS and app stores.
