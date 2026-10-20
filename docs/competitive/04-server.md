# Competitive: implementation and operation

The app now includes accounts with a unique account name and password, community lobbies, code previews, creator-controlled start, relative/absolute charts, results, +30% winner bonuses, and −10% early-leave penalties. All app copy is English. The design documents remain the original German specification.

## Local setup

Use Node **24 LTS**. The API uses Node's built-in HTTP, crypto and SQLite modules. No external provider, billing account or hosted service is created.

1. Run `npm install`.
2. Copy `.env.example` to `.env.local` and set `EXPO_PUBLIC_COMPETITIVE_API_URL`.
3. Run `npm run server` in one terminal.
4. Run `npm start` in another terminal. Restart Metro after changing the public environment variable.

The API binds to `127.0.0.1:3001` by default and saves `competitive.sqlite` in the working directory. For two phones on the same network, set `HOST=0.0.0.0` and use the computer's LAN address in the app. Configure `COMPETITIVE_ORIGINS` for web testing. Native development builds must be rebuilt after adding `expo-secure-store` and `expo-network`; use `npx eas-cli@latest build --profile development`. Expo Go also bundles these modules.

Example PowerShell API configuration:

```powershell
$env:HOST = '0.0.0.0'
$env:PORT = '3001'
$env:COMPETITIVE_ORIGINS = 'http://localhost:8081,http://192.168.1.20:8081'
$env:COMPETITIVE_DB = 'C:\data\tracker\competitive.sqlite'
npm run server
```

For browser authentication, the app and API must use the **same site**: use `localhost` consistently during development, or HTTPS subdomains of the same domain in production. Browser sessions use HttpOnly, SameSite=Strict cookies; native sessions use SecureStore. Passwords are salted and hashed with scrypt, never saved by the app. Sessions expire after 30 days. Accounts use a unique account name and password without email verification or an external email provider. See [Accounts](../accounts.md) for migration and sign-in details.

## Hosting

Before distributing the app, deploy this API behind HTTPS, set `NODE_ENV=production`, configure the exact web origins with `COMPETITIVE_ORIGINS` (comma-separated), and set the public API URL at build time. Release clients reject HTTP endpoints. Keep the API process running with your host's process manager. Its 15-second job finalizes rounds even when no client is open; every authenticated request also finalizes overdue rounds.

Use one API instance with a persistent SQLite volume. Back up the database using SQLite's online backup facilities; copying only the main file while WAL writes are active is insufficient. Restrict database file access. The application rate-limits account requests and code lookups by connection address; a reverse proxy should enforce its own per-client limits. The API deliberately does not trust arbitrary forwarded-IP headers.

The Oracle deployment uses systemd, Caddy and a persistent SQLite database. See [05-oracle.md](05-oracle.md) for the deployed address, maintenance and backup instructions. An app build without `EXPO_PUBLIC_COMPETITIVE_API_URL` shows an explicit connection-configuration state and cannot create real accounts or communities.

## Local and server progress

After signing in, explicitly connect the active personal run once. Its current value becomes the server opening balance. Existing completion identities are blocked from earning rewards again. This is a voluntary trust-based comparison; the opening local balance and real-world completion claims cannot be independently verified. A backup never overwrites an established server run. The app shows both its local stock and the confirmed server stock, with a conflict notice when run identities differ. Account sync now restores the complete personal run on another device. For older unconnected devices, explicitly choose “Use account progress” to connect future local actions to the existing server run. This uploads no old history and does not reset the server balance. Later confirmed consequences apply once to the connected local run.

Subsequent completions and undo actions enter an account-scoped outbox **in the same SQLite/IndexedDB transaction as the local action**. Records contain stable event/completion/action/run identities, difficulty, date, occurrence time, recorded time, and community identity. Competitive event records contain no private titles. The separate private account snapshot includes habit and task titles so other devices can restore them; other players cannot access that snapshot. Importing a backup preserves the existing outbox and does not generate completion uploads. Backups exclude session, account and queue data. Signing out requires confirmation of queued actions; clearing local tracking is disabled until sign-out.

The app sends queued records when connectivity returns while the app is running, on foreground return, and on foreground retries. The operating system can suspend a closed/backgrounded app; uploads resume on the next foreground session. No always-on background delivery is promised.

The server stores event receipts by account and event ID. If the response is lost, a retry receives the same receipt and cannot grant another reward. Confirmed receipts are removed locally only after a successful local save. Failed or expired sessions keep the outbox for reauthentication with the same account. Requests to create, join, start, connect or leave have durable request identities, so timeouts and app restarts cannot duplicate them.

Accepted offline records replay at their original validated timestamps, in chronological order, including time loss and later percentage rewards. The server checks date consistency, run identity, existing action identities, future timestamps, membership and round deadlines. Historical entries before the round never change its frozen starting balance. A closed round rejects later arrivals, even if their claimed occurrence time was earlier. The app shows these receipts separately and retains local history.

Community membership, effects and results use a single SQLite transaction. There is one open membership per account, enforced by a database index. Lobbies allow at most 20 distinct players. Chart series have at most 258 points per player, preserving endpoints and bucket extrema. History summaries load without charts; full results load on demand. The creator alone starts with at least two connected positive runs. Leaving the creator's lobby cancels it. Shared first place rewards all tied winners only when at least two participants remain. Finished and exited results remain visible; deleted accounts display “Deleted account”.

## Validation

```sh
npm run lint
npm run typecheck
npm test
npm run server:build
npx expo export --platform web
```

The automated suite includes real HTTP authentication, secure cookie attributes, CORS rejection, account-scoped sessions, baseline protection, relative ranking, offline timestamp replay, duplicate receipts, undo, transactional membership rules, creator authority, deadline rejection, ties, once-only effects and anonymized history.

Before release, exercise two accounts on two physical devices through create/join/start, airplane mode, reconnect, force-close/reopen, early leave and expiry. Check the real hosting origin/cookies, SecureStore session persistence, font scaling and screen reader navigation on iOS and Android.

API references checked for this implementation: [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/), [SecureStore](https://docs.expo.dev/versions/v57.0.0/sdk/securestore/), [Network](https://docs.expo.dev/versions/v57.0.0/sdk/network/), [SQLite](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/), [React Native AppState](https://reactnative.dev/docs/appstate), [Node SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html).
