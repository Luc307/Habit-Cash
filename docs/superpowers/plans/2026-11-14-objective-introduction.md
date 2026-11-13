# First-objective introduction Implementation Plan

> **For agentic workers:** Use superpowers:executing-plans or superpowers:subagent-driven-development.

**Goal:** Teach the core objective and stock loop through one first-run experience.

**Architecture:** Keep the existing tour provider entry points. Build the three-step habit setup and chart demonstration together. Use the domain model for simulation and real habit persistence.

**Tech Stack:** Expo 57, React Native, react-native-svg, Node test runner.

**Spec:** docs/superpowers/specs/2026-11-14-objective-introduction-design.md

- [x] Replace obsolete phase tests with coverage for temporary stock and idempotent first-habit persistence. Run the failing tests.
- [x] Implement domain helpers, the fullscreen tour and the animated stock demonstration. Remove obsolete onboarding-only UI.
- [ ] Verify lint, types, tests, web export and touch/keyboard browser flows. Deploy through Oracle and verify the installed commit.
