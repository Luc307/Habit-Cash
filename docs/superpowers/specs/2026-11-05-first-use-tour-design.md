# First-use guided tour

Status: superseded by Luc’s fullscreen, noninteractive introduction request. See docs/superpowers/plans/2026-11-05-fullscreen-introduction.md for the implemented replacement. The older tour below is historical.

## Intent

Help a new user understand the daily loop by seeing the app, with little reading and no required practice. Luc chose a mix of a guided screen tour and interaction, weighted toward the guided tour because exercises can feel like chores.

## Approaches and decision

- Interactive walkthrough: strong cause and effect, but requires more user effort.
- Screen tour: highlights the existing interface with short explanations, but can be too passive.
- Selected direction: a screen-led tour with small automatic demonstrations and at most one optional interaction. Existing screens and controls remain the visual foundation.

## Proposed flow

Four short, self-paced stops. Each has a short heading, one explanatory sentence, a clear Next action, Back where applicable, and no Skip or dismiss action. No timed advance or mandatory exercise.

1. **Plan your day.** Show Habits and highlight adding an objective. Briefly distinguish recurring habits, one-off tasks, and quit objectives through the existing controls.
2. **Complete. See the change.** Show Home, an objective completion, and its effect on the fictional stock chart. If there is no suitable objective, use a clearly labelled, temporary example that never changes saved habits or stock. An optional tap can replay this demonstration; Next never depends on it. Explain that unfinished plans can lower stock. Label stock as fictional.
3. **See your progress.** Show Tracking and highlight daily progress. Briefly point out Community for friends and Competitive for photo-backed rounds through their actual navigation controls. Do not require sign-in, joining, or photo upload.
4. **Helping fund the app.** Present two possible future options side by side when space permits: Ads and One-time payment. Mark both as under consideration, with details and pricing undecided. They are informational, not purchase or consent controls. End with Start using the app and return to Home.

Target roughly 20â€“30 seconds at a normal reading pace, with no enforced duration. This timing and the four-stop structure are proposed implementation choices, not commitments already made by Luc.

## Behavior and implementation boundaries

- Automatically show once per device after the existing opening animation, only when local data is ready and the main app is visible. Keep the opening animation's existing daily rules intact.
- Persist completion locally. Account sync, sign-in/out, and backup import must not reset this device-specific marker. Interrupted unfinished tours may restart on the next opening; completed tours must not.
- Add Replay introduction in Settings. Replay does not reset the saved completion marker.
- Build on the current Expo Router, theme, motion helpers, and storage. No new dependencies or native modules are expected.
- Preserve current cream/navy/blue appearance, safe areas, readable type, and existing app behavior. Use brief fades and restrained highlights. Respect reduced motion, screen readers, keyboard interaction, large text, and small phones. Allow scrolling rather than truncating essential copy.
- Demo changes stay temporary. No tutorial completion may modify real objectives, stock, community participation, notifications, purchases, consent, or analytics.
- Existing uncommitted project changes must remain intact.

## Verification and delivery

Test first launch, completion, mandatory progression, restart, replay, and preservation across account/backup operations. Confirm the example cannot mutate user data. Visually check small mobile layouts, light/dark appearance, reduced motion, and keyboard access. Run lint, typecheck, and the project tests. Export and deploy the web app through the existing Oracle deployment, then check the public app and API health. Oracle deployment does not distribute a native app update; report native-device testing limitations accurately.

## Approval

Luc approved implementation. His amendment removes Skip; all four steps must be visited before entering the app.
