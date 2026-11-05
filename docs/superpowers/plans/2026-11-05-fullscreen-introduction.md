# Fullscreen Introduction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the guided tour with a fullscreen, automatic, expressive introduction and keyboard 6 replay tool.

**Architecture:** Keep the existing first-use completion marker and opening-animation coordination. Replace the tour's target measurement, navigation and example controls with four timed scenes inside an opaque fullscreen modal. Existing theme, icons and React Native animation cover the entire feature.

**Tech Stack:** Expo 57, React Native, existing storage/theme/motion; no new dependencies.

**Spec:** Luc's latest correction supersedes the previous guided-tour design: no practice, interface demonstrations, highlighting, zooming or intro controls; dedicated fullscreen text and small icons; automatic smooth playback; press 6 to replay.

## Global Constraints

- Preserve once-per-device completion, account/import isolation, Settings replay, and mandatory first-use playback.
- Show only essential planning, fictional stock, progress, and undecided ads/payment information.
- Four scenes, approximately 25 seconds total; extend reading time for a screen reader. Pause playback while backgrounded or the opening animation is visible.
- Bold existing typography, opaque theme canvas, compact icons, restrained entrance/exit transitions; honor reduced motion.
- Keyboard 6 must work in the deployed browser, ignore editable fields, repeated keys and modifier combinations, and restart from scene one.
- Remove target wrappers and scroll measurement without changing unrelated app behavior or ongoing work.
- Run lint, typecheck, tests, mobile browser checks, Oracle deployment and public health checks.

## Review Focus

- Timers must not consume scenes while hidden/backgrounded.
- Replaying during a pending save must not close a new playback.
- Store refreshes, theme changes and rotation must not restart scene dwell times.
- Completion is persisted only after the last scene; failed saves keep an explicit retry.
- Large text/small screens must not truncate required copy; no app content may show through.

### Task 1: Keyboard replay contract

Files: tests/first-use-intro.test.ts, src/domain/first-use-intro.ts.

- [x] Write and run failing tests for plain 6, other keys, typing, modifiers and repeats.
- [x] Implement shouldReplayIntroduction(event, editing) and verify tests pass.

### Task 2: Fullscreen playback and cleanup

Files: src/components/first-use-tour.tsx, src/components/tour-context.ts, src/components/ui.tsx, four src/app/(tabs) screens/layouts.

- [x] Replace interactive tour with automatic fullscreen scenes; retain provider/replay interface for callers.
- [x] Register 6 replay, cancel timers/animations when hidden, protect save/replay races, support readable reduced-motion playback.
- [x] Remove measurement/scroll contexts and all TourTarget wrappers; preserve the underlying layout spacing.
- [x] Check automatic progression, completion/reload, replay key, keyboard dismissal protection and phone layouts in browser.

### Task 3: Verify and deploy

- [x] Review feature, run lint/typecheck/full tests and design detector.
- [x] Update product/design notes to replace the old tour description.
- [x] Deploy through the existing Oracle script; verify public health and published replay.

## Execution ledger

- Ruling: proceed with the explicit correction without a new design interview. The user has specified the replacement and requested implementation.
- Ruling: keep source filenames/provider names stable to reduce unrelated changes; the rendered experience becomes an automatic introduction.

- Task 1 complete: missing replay module test failed, then both shortcut tests passed.
- Independent review: no actionable defects. Timer cancellation, replay/save race, typing guards and completion isolation checked; 15 focused tests passed.
- Browser: 6 starts fullscreen playback; scenes advance without controls or route changes. Light and dark canvases checked. 320×667 and 390×844 browser overrides checked; stock scene remains readable on the small viewport. Modal entry is opaque, with animation applied only to its content.
- Deployment: tracker-20261105-221511-53dd31e; lint, typecheck, all 212 tests, production export, Oracle install/backup restore checks passed. Public API returned status ok.

- Fresh-device production-origin check: automatic intro reached all four scenes and opened Home without input; cold reload stayed on Home without repeating the introduction. Native device rendering and screen-reader behavior remain untested.

- Published keyboard 6 verified: starts the new fullscreen scene and automatically progresses. Preview saved outside the repo. All requested implementation and web deployment work complete. Native-device and screen-reader checks remain a delivery limitation.
