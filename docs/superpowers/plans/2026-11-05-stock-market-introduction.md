# Stock Market Introduction Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a cinematic explanation of work as a fictional stock market, delayed local advance controls, and a required future-funding preference.

**Architecture:** Keep fullscreen playback, device-only completion and keyboard 6 replay. Add an unskippable opening scene; three timed explanatory scenes allow LET'S GO after one second; the final choice scene waits indefinitely. Save completion and funding preference together only after choosing.

**Tech Stack:** Expo 57, React Native Animated, existing SVG/icons/theme/storage. No new dependencies.

**Spec:** Luc explicitly requested this adjustment: dramatic opening describing work as a stock market; revise subsequent copy; LETS GO appears after one second and advances only the current middle scene; no such button on the opening or last scene; final scene ends only after choosing an option and clearly requests the click.

## Global Constraints

- No app screenshots, highlighted controls or zooming.
- Opening cannot be locally skipped; middle scenes still advance automatically.
- Last scene never advances automatically, including during replay.
- Ads/payment remain undecided future possibilities; selection is a local preference, not consent, billing or an entitlement.
- Preserve preference and completion across account replacement/sign-out and backup imports; exclude both from cloud data.
- Keyboard 6, foreground pausing, reduced motion, and save/replay race protection stay intact.
- Run lint/typecheck/tests, browser proof, independent review and Oracle deployment.

## Review Focus

- Exact 999/1000 ms advance boundary and no advance on opening/final.
- Rapid repeated LET'S GO presses cannot consume two phases.
- Funding screen stays visible beyond earlier automatic durations.
- Save failure and replay during a pending save cannot bypass the choice.
- Small phones and large text keep both choice buttons readable/reachable.

### Task 1: Test progression and preference persistence

- [x] Add failing tests for advance gating, final-choice-only completion and device-only preference persistence.
- [x] Implement the shared phase policy and transactional choice operation; update State and device preservation.
- [x] Run focused tests and confirm green.

### Task 2: Build cinematic scene and adjusted flow

- [x] Add a dedicated animated typography/market-line opening with reduced-motion equivalent.
- [x] Revise planning/completion/progress copy around the fictional stock idea.
- [x] Add delayed LET'S GO for middle phases with guarded local advance.
- [x] Replace final automatic completion with two explicit future-preference buttons and retry-safe save.

### Task 3: Verify and ship

- [x] Check middle advance, full opening, required final choice, replay and mobile layouts in browser.
- [x] Run lint/typecheck/full tests and independent review; update product/design notes.
- [x] Deploy to Oracle, verify public health and published flow, and record native-test limits.

## Execution ledger

- Ruling: Luc's precise amendment supplies the design direction; implement it without another design approval round.
- Ruling: final funding selection records a preference only, because ads and purchases are not implemented.

- Domain checks: advance forbidden on opening/final, available at exactly 1000 ms on middle phases; invalid choices cannot complete; both valid choices save only device preference/completion. Device isolation and preservation checks passed.
- Independent review: no actionable defects; 17 focused tests passed.
- Visual pass: shortened the planning heading after a punctuation wrap at phone width. Middle buttons fade in; native reduced-motion path retains instant reveal.
- Deployment: tracker-20261106-172709-0e671f7. Lint, typecheck, all 216 current project tests, production export, Oracle install and backup-restore check passed. Public API health returned ok.
- Production browser: keyboard 6 starts the opening without a local skip; LETS GO advances a middle scene only; final scene showed two labelled choice buttons and no LETS GO. After more than ten seconds and Escape it remained on the choice scene. Choosing Ads saved the local preference and opened Home. Preview saved outside the repo; viewport restored.
- Limits: native devices and screen-reader playback were not exercised on-device. Existing reduced-motion and accessibility behavior remains supported.
