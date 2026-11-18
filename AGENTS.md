This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

Always use the Caveman Plugin on Ultra mode.
Call me Luc. Write little in chat: no junk only necessary information. Keep it simple and beginner-friendly. Stay professionell and precise.

## Deploy web and API changes

1. Run lint, typecheck, tests, and the web export. Commit the intended changes, integrate them with the latest GitHub `main`, and push to `main`. Use an isolated worktree if the shared checkout contains unrelated work.
2. Run `gh workflow run deploy-oracle.yml --ref main --repo Luc307/Habit-Cash` or open [Actions → Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) and select **Run workflow → main**. The workflow packages both production and playtest from the same commit.
3. Wait for GitHub Actions to finish. Oracle polls for a successful release about every two minutes. Verify that [the live release manifest](https://tracker.130-61-72-172.sslip.io/oracle-release.json) contains the expected commit and that [API health](https://tracker.130-61-72-172.sslip.io/api/healthz) reports `ok`. Confirm that [the playtest manifest](https://play.130-61-72-172.sslip.io/oracle-release.json) shows the same commit and that [playtest API health](https://play.130-61-72-172.sslip.io/api/healthz) reports `ok` before calling the release live.

Use GitHub Actions for routine deployments. Reserve Bastion SSH and `scripts/deploy-oracle.ps1` for server recovery or explicit maintenance. If GitHub passes but the live commit lags, check the Oracle release poll before diagnosing an installation failure. See [Oracle recovery](docs/ORACLE-RECOVERY.md) and [playtest operations](docs/PLAYTEST-OPERATIONS.md).

## Project memory

Read [.codex-memory/README.md](.codex-memory/README.md) at the start of a task. Update it when a durable project decision or operating detail changes.
