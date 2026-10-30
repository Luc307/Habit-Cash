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

## Competitive developer tools

Open **Competitive → Developer tools** inside the app, including the deployed web app. No separate server or development build is needed.

1. Sign in, expand **Developer tools**, and tap **Create test community**. A test community uses your community slot, so finish or leave any existing community first.
2. Tap **Add test opponent** (up to three), then use the normal **Start round** button. A real tracking run is not required.
3. Use **Add progress** for yourself or an opponent to test chart updates and rankings. **Finish round now** ends only this test round immediately.
4. Use the normal leave controls to test departure. Create another test community after finishing or leaving.

Test communities are private and clearly labeled. Simulated scores, bonuses and leave penalties never change your real account stock, saved habits or other communities. Test results remain in your account’s round history. Developer tools also show queued/rejected action counts and manual synchronization.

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
