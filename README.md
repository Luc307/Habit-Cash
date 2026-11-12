# Habit Cash - Build. Grow. Compete.

Habit tracker for iOS, Android and web. The Oracle deployment serves the web app and API.

## Set up Habit Cash on a new machine

1. Sign in to GitHub with access to the private repository and clone `https://github.com/Luc307/Expo.git`.
2. Install Node.js 24 LTS and run `npm ci`.
3. Copy `.env.example` to `.env.local`. Keep the local API URL for Expo Web. On a phone, use the computer's LAN address in that URL and start the API with `HOST=0.0.0.0`.
4. Run `npm run server` and, in a second terminal, `npm start`. For web, run `npm run web -- --localhost` and open the localhost URL.

Commit and push source, assets, lockfiles and shared configuration to sync your work. Git ignores installed dependencies, generated builds, local environment files and SQLite data. Local app data is device-specific. Use account sync or export a backup when moving app data. Set up EAS access or Oracle SSH credentials separately when you need to build signed apps or deploy.

## Check and deploy

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run server:build` and `npx expo export --platform web`. Windows PowerShell can use `npm.cmd` and `npx.cmd`.

After [one-time Oracle setup](docs/OPERATIONS.md#deploy-from-github), use **Actions → Deploy to Oracle → Run workflow** on `main` to deploy the web app and API. The [launch page](launch/README.md) deploys separately. See the [release checklist](docs/RELEASE.md) for native builds and store submission.

## Project references

- [Product rules](PRODUCT.md) and [design](DESIGN.md)
- [Roadmap](docs/ROADMAP.md) and [security and privacy](docs/SECURITY-PRIVACY.md)
- [Codex project memory](.codex-memory/README.md)

Community and Competitive each expose **Developer tools** for simulating matches. Community test rounds use your community slot and remain in your round history. Competitive simulations run locally and reset when you reload or exit test mode.
