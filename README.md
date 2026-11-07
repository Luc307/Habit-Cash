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



## Community developer tools



Open **Community → Developer tools** inside the app, including the deployed web app. No separate server or development build is needed.



1. Sign in, expand **Developer tools**, and tap **Create test community**. A test community uses your community slot, so finish or leave any existing community first.

2. Tap **Add test opponent** (up to three), then use the normal **Start round** button. A real tracking run is not required.

3. Use **Add progress** for yourself or an opponent to test chart updates and rankings. **Finish round now** ends only this test round immediately.

4. Use the normal leave controls to test departure. Create another test community after finishing or leaving.



Test communities are private and clearly labeled. Simulated scores, bonuses and leave penalties never change your real account stock, saved habits or other communities. Test results remain in your account’s round history. Developer tools also show queued/rejected action counts and manual synchronization.



## Ranked Competitive



Competitive matches three random players for a 24-hour habit round. Normal completions count toward competition after photo upload. Two reversible opponent flags remove that evidence’s credit. Flags close 12 hours after play ends. League badges are cosmetic and never affect personal stock. See [Product behavior](PRODUCT.md) for evidence, rating and privacy rules.



Camera capture requires an updated native build with the camera permission. The deployed web version supports camera capture and photo uploads. System notifications work while the web app is open. Native background push requires a rebuilt app with expo-notifications and configured EAS FCM/APNs credentials; Oracle delivers registered Expo push tokens.



## Checks



```powershell

npm.cmd run lint

npm.cmd run typecheck

npm.cmd test

npm.cmd run server:build

npx.cmd expo export --platform web

```



## Deploy



Run `scripts/deploy-oracle.ps1` after the checks pass. It builds an immutable release, backs up the server database, switches releases atomically, and checks the live API. It uses the protected key outside the repository at `%USERPROFILE%\.ssh\tracker-oracle-2026-11` (or `TRACKER_SSH_KEY` / `-IdentityFile`) and requires a trusted SSH host key. The former tracked key has been revoked. Never commit deployment credentials.



## Product and operations



- [Product behavior and data](PRODUCT.md)

- [Release blockers](docs/RELEASE.md)

- [Server operations and recovery](docs/OPERATIONS.md)



## Competitive test controls



Competitive has a collapsed Developer tools section. Create a private local test match, add progress for yourself or either simulated opponent, finish it, and exit test mode. Results are available through the league sheet. Test mode also accepts local photo evidence for objectives completed after the test starts. Test photos appear in the local feed, thumbnail and percentage progress. Simulations never send photos to the server or change real matches, rating, stock, or habits; they reset on reload or Exit test mode.



