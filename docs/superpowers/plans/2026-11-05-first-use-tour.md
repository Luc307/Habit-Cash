# First-use Tour Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship a brief mandatory first-use guided tour with no Skip control.

**Architecture:** A root-level tour provider coordinates a modal guide over real routes and small temporary examples. Store a device-only completion marker in existing local state; preserve it across imports and account replacement. Wait for the opening animation before showing the guide.

**Tech Stack:** Expo SDK 57, Expo Router, React Native, existing theme/motion/storage, Node tests.

**Spec:** docs/superpowers/specs/2026-11-05-first-use-tour-design.md. Luc approved implementation and amended the flow to prohibit skipping.

## Global Constraints

- Four self-paced stops, Next and Back; no Skip, dismiss, swipe-to-close, or required exercise.
- Existing real-screen behavior, local data, and uncommitted work stay intact.
- No new dependency; fictional examples never modify real progress.
- Upcoming ads/payment options are informational and undecided.
- Run lint, typecheck, tests, production export, visual checks, Oracle deployment and public health checks.

## Review Focus

- Closing/reloading an unfinished tour must not bypass it.
- Downloading account data or importing a backup must not clear local completion.
- System back, backdrop and Escape must not dismiss the first-use guide.
- Opening animation and foreground transitions must not overlap the guide.
- Small screens and large text must retain access to the final action and save retry.

### Task 1: Persist local tour completion

Files: src/domain/model.ts, src/domain/account.ts, src/data/account-sync.ts, src/app/settings.tsx, tests/persistence.test.ts, tests/account-sync.test.ts.

Interface: optional State.tourCompleted: boolean. Existing update transaction persists only after final action succeeds.

- [x] Write tests for local reload, cloud exclusion, backup exclusion and account-download preservation; run and observe failure.
- [x] Add marker and preserve it in account-download/import replacements. Verify targeted tests pass.

### Task 2: Build guided flow

Files: src/components/first-use-tour.tsx, src/components/session-intro.tsx, src/app/_layout.tsx, src/app/settings.tsx, src/app/(tabs)/habits.tsx, src/app/(tabs)/index.tsx, src/app/(tabs)/tracking.tsx.

Interfaces: FirstUseTourProvider wraps navigation; useFirstUseTour exposes replay(); TourTarget reports the actual highlighted region; opening visibility suspends the tour.

- [x] Build four stops over Habits, Home, Tracking and funding, with real measured highlights and a temporary completion example where needed.
- [x] Guard completion by successful persistence, keep errors retryable, prevent dismissal, add Settings replay.
- [x] Verify mandatory progression, reload/replay and accessible scrolling in browser; check light/dark and reduced motion.

### Task 3: Verify and deploy

- [x] Run lint/typecheck/full tests, inspect changed diff and design detector, then fix observed issues.
- [x] Run existing Oracle deployment, which repeats checks and exports production web; verify public health and served tour.
- [x] Update product/design notes and record evidence below. Do not commit unrelated user changes.

## Execution ledger

- Ruling: Execute directly after plan creation because Luc explicitly approved implementation; no additional approval gate.
- Ruling: Use a feature branch in the existing working directory. Many ongoing uncommitted changes form the current app; a clean worktree would omit them.
- Ruling: No Skip supersedes the original design. Completion is saved only at the end.

- Task 1 complete: watched cloud exclusion and replacement tests fail, then pass. Shared preserveDeviceState also covers sign-out and backup replacement.
- Review: independent reviewer found sign-out reset, hidden daily progress, and covered tab navigation. All three corrected.
- Ruling: use router.navigate for tab tour transitions. Repeated router.replace transitions stalled at Home in the custom tab navigator; navigate passed the same browser sequence.
- Browser checks: Escape/backdrop protection, unfinished reload, real route progression and 320×667/390×844 layouts exercised. Remaining: final completion, replay, deployment.

- Task 2 complete: local browser verified mandatory progression, no Escape/backdrop dismissal, unfinished restart, completion surviving reload, Settings replay, 320×667 and 390×844 layouts.
- Final review: independent reviewer verified all three fixes, no critical introduced defects; 13 targeted checks passed.
- Task 3 complete: lint/typecheck passed; all 210 tests passed; design detector returned no findings. Oracle deployment tracker-20261105-220002-53dd31e passed production export, installation, backup restore check and public API health. Published four-step sequence and completed cold reload verified in browser.
- Limits: native devices, large accessibility text, light-mode rendering and OS reduced-motion mode were not visually exercised. Existing theme and reduced-motion helpers are used; native distribution requires a separate app update.
