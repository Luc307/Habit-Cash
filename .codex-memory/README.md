# Codex project memory

Read this after AGENTS.md when starting work. Keep it short. Update it when a durable decision, invariant or operating detail changes. Use linked docs for detail and Git for history. Keep credentials, personal data and chat transcripts out of this folder.

- Habit Cash uses Expo Router in `src/app/`, reusable UI in `src/components/`, client persistence and API calls in `src/data/`, and business rules in `src/domain/`. The Node/SQLite API lives in `server/`.
- `PRODUCT.md` defines behavior. Review it and the domain tests before changing streaks, planning days, stock, account sync or ranked scoring. Planning day and ranked deadlines use different calendars. Preserve migration markers and legacy saves.
- Read `DESIGN.md` before visual work. Store art under `docs/store/` is a release deliverable. The design references named in `.impeccable/design.json` are intentional.
- Use `README.md` for new-machine setup and `docs/RELEASE.md` for signed builds. After VM setup, the GitHub **Deploy to Oracle** workflow releases web and API. Bastion handles setup and recovery. See `docs/OPERATIONS.md`. The launch page deploys separately. Native builds use EAS.
- The repository is private. Track reproducible project inputs and shared decisions. Retrieve deployment credentials separately. Use account sync or backup export to transfer app data.
