# Habit Cash agent guide

Habit Cash is an Expo and React Native application for the browser, iOS and Android. Use mobile-first layouts, preserve native accessibility and keep personal tracking local-first.

## Start here

- Read [.codex-memory/README.md](.codex-memory/README.md) and check the Git status and recent commits. Preserve unrelated work. Update memory when an operating rule or durable decision changes.
- Use [TECHNICAL.md](TECHNICAL.md) for features, source locations, scoring, visual rules and operations.
- Use Caveman Ultra in chat. Address Luc. Keep explanations short, clear and professional.

## Work with the installed Expo SDK

1. Read the Expo major version in `package.json`.
2. Fetch the matching versioned documentation at `https://docs.expo.dev/versions/v<major>.0.0/` before changing an Expo, EAS or React Native API. Use the [Expo documentation index](https://docs.expo.dev/llms.txt) to find and read the specific reference.
3. Use [Expo Router](https://docs.expo.dev/router/introduction.md) for routes in `src/app/` and layouts in `_layout.tsx`. Keep reusable components, hooks and utilities outside the route tree.
4. Prefer recommended Expo modules. Add packages with `npx expo install <package>`. If a Bun lockfile is present, use `bunx` in place of `npx`.
5. When native folders are absent, configure native behavior in app config and plugins. Generated `ios/` and `android/` folders are managed by Expo. Native modules outside Expo Go require a development build.
6. Use [EAS](https://docs.expo.dev/eas/index.md) for native build, signing, submission and updates. Run `npx eas-cli@latest <command>`, or `bunx eas-cli <command>` in a Bun project. App Store and Google Play publication are outside the current release plan.

Run `npm run lint` and `npm run typecheck` before marking changes complete. Use `npx expo-doctor` to inspect Expo setup and `npx expo install --fix` when correcting incompatible dependencies.

## Deploy web and API changes

1. Run lint, typecheck, tests, and `npx expo export --platform web`. Commit the intended changes, integrate with the latest GitHub `main`, and push to `main`. Use an isolated worktree if the shared checkout contains unrelated work.
2. Run `gh workflow run deploy-oracle.yml --ref main --repo Luc307/Habit-Cash`. The [workflow](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) packages production and Playtest from the same commit.
3. Wait for GitHub Actions to finish. Oracle polls about every two minutes. Confirm both the [production manifest](https://tracker.130-61-72-172.sslip.io/oracle-release.json) and [Playtest manifest](https://play.130-61-72-172.sslip.io/oracle-release.json) contain the expected commit. Check that [production health](https://tracker.130-61-72-172.sslip.io/api/healthz) and [Playtest health](https://play.130-61-72-172.sslip.io/api/healthz) report `ok`.

Use Actions for routine deployments. Reserve Bastion SSH and `scripts/deploy-oracle.ps1` for recovery or explicit maintenance. If the workflow passes and a live commit lags, check the release poll first. See [Oracle recovery](TECHNICAL.md#oracle-recovery) and [Playtest operations](TECHNICAL.md#playtest-operations).

Keep it simple and efficient. Work structured.
