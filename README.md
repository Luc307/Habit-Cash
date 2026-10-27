# 2027 Tracker

An English habit tracker for iOS, Android, and web. The Oracle web app and API are live. The native app is not yet ready for store release; see [Release blockers](docs/RELEASE.md).

## Start locally

Requires Node.js 24 LTS.

```powershell
npm.cmd ci
npm.cmd run server
```

In a second terminal, run `npm.cmd start` and open the app in Expo. To use web, run `npm.cmd run web -- --localhost`. Set `EXPO_PUBLIC_COMPETITIVE_API_URL` in `.env.local` when testing accounts or communities.

Local web storage persists, but the web app does not support a cold offline start.

## Checks

```powershell
npm.cmd run lint
npm.cmd run typecheck
npm.cmd test
npm.cmd run server:build
npx.cmd expo export --platform web
```

## Deploy

Run `scripts/deploy-oracle.ps1` after the checks pass. It builds an immutable release, backs up the server database, switches releases atomically, and checks the live API. It uses `tracker-oracle-project.key` in the project root and requires a trusted SSH host key. The private key and `tracker-oracle-project.key.pub` are intentionally tracked in this private repository.

## Product and operations

- [Product behavior and data](PRODUCT.md)
- [Release blockers](docs/RELEASE.md)
- [Server operations and recovery](docs/OPERATIONS.md)
