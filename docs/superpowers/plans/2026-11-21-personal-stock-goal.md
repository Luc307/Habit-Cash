# Personal stock goal

**Goal.** Give the stock value a personal reason and show a recent action that moved it.

**Approach.** Add one optional goal to the account snapshot. The Home stock card links to a short editor for the name and related habits. The card shows the latest positive check-in from the displayed run using the existing replay result. The goal row counts linked habit check-ins from Monday through today in the planning time zone.

- [x] Test gain attribution for backfills, undo, losses and previous runs. Reuse replay amounts and prefer the most recently recorded eligible action.
- [x] Test goal validation and snapshot round trips, including legacy backups, Unicode names and rejected item IDs. Keep the goal out of competition planning requests.
- [x] Add the editor and Home card rows with existing screen, field and button styles. Preserve separate access to the chart and milestones.
- [x] Run lint, typecheck, tests and web export. Smoke-test the mobile-width web flow and commit to the feature branch.
