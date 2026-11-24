# Habit Cash redesign implementation prompt

Implement the Habit Cash redesign in this Expo repo. Luc approved proceeding with Tick as a recurring companion. Use Caveman Ultra for chat, Ponytail for lean code, Impeccable for visual craft, and Superpowers for verification. Build the working app from the selected older visual direction and the changes below.

## Start here

- Read `AGENTS.md`, `.codex-memory/README.md`, `PRODUCT.md`, and `DESIGN.md`. Verify the checkout, outstanding work, and the newest available `origin/main`. Preserve in-progress changes. Read the Expo docs for the installed SDK before changing Expo or React Native APIs.
- Read [the earlier Tick brief](TICK-DESIGN-BRIEF.md) for scene behavior and implementation entry points. Treat this prompt as the source of truth for the selected artwork and composition.
- Inspect the three images before implementation. Use their distinct roles when translating them into the real app.

| Reference | Use |
| --- | --- |
| [Selected positioning V1](design-references/positioningV1.png) | Main composition reference. Keep the dark blue upper bubble, sweeping asymmetric seam, and clear work area. Apply the cream background, new header, stock layout, and icon-only navigation specified below. |
| [Original fluid layout reference](design-references/fluid-screen-reference.png) | Follow the asymmetric join and continuous flow between the colored section and reading surface. |
| [Selected older Tick artwork](design-references/tick-character.png) | Orange creature with a peaked back, stubby feet, and a small pale-blue check on his chest. Use this for the new header icon and character poses. |

## The design

Habit Cash turns daily follow-through into a fictional stock price. Make the relationship between a saved check-in and stock movement the clearest, most memorable interaction in the app.

Use the dark blue top bubble on every page, with the page title inside it. Keep a smaller `Habit Cash` wordmark at the upper left, replace the flag with the animated Tick icon, and keep the existing Account button at the upper right on every page. Fit the account affordance into the safe area and preserve back navigation on secondary pages. Below the bubble, use a plain cream workspace. Reuse one asymmetric seam at different heights. Home needs room for the stock view. Progress, Plan, Goals, Compete, and secondary pages can use shallower bubbles so their content starts sooner.

### Home

- Put the live stock value and complete share/stock chart view inside the bubble. Use the **All** history view on Home and keep the screen close to the current version, with reworked colors and spacing. Trace the existing range behavior, chart data, gain attribution, and any share controls or output on the current branch before changing the UI. Keep the existing entry into Progress. Remove the visible `Stock value` caption, keeping its accessible equivalent.
- Make `Today` smaller, with date navigation in the section header. Put the first check-in within easy reach. Use one flat list with subtle separators and 56–64 point starting row heights. Left column holds the objective name and a smaller `Habit`, `Task`, or `Quit` label. Show `Overdue` beside the type when applicable. Right-align the signed value, with the check-off control at the far right. Allow a long name or larger text to wrap before moving or shrinking controls. Preserve separate edit, completion, undo, relapse, and read-only behaviors where applicable.
- Carry the same hierarchy to other pages. Keep existing actions, controls, and states on the screens where users need them.

Start with Night Ink `#141E3D` for the bubble, plain Cream `#FCF5EE` for the workspace, Persimmon `#FF5C34` for Tick and selected accents, and Cool Blue `#D7EFFF` for chart details and Tick's chest mark. Verify contrast in both appearances through the existing theme. Keep stock numerals tabular and leave generous space around the real controls.

### Navigation

Use the five existing tabs with icons only and accessible names, selected states, and unread badges. On supported iOS, start with Expo Router's system-native tabs and verify the installed SDK's API and label visibility behavior. Evaluate tab selection, touch and scroll responses, keyboard and safe-area insets, reselect behavior, and native minimization where supported. Use the system Liquid Glass effect when available. Preserve existing route and swipe behavior by testing both navigation paths before replacing the current implementation. If native tabs cannot cover a required behavior, adapt the existing navigator and native glass surface on iOS. Keep an accessible matching fallback on Android, web, and older iOS. [Apple tab bar guidance](https://developer.apple.com/design/human-interface-guidelines/tab-bars) · [Expo Router native tabs](https://docs.expo.dev/router/advanced/native-tabs/)

## Tick

Build the new header icon as a reusable, original vector using the existing SVG dependency. Start at about 24 points with Tick's orange silhouette and pale-blue chest check. Add the dark eyes and smile where they read at the rendered size. Give the icon a gentle lean and settle using a native-driven transform or a CSS transform on web. Keep its slot fixed and pause idle motion when its screen is offscreen, the app is inactive, or reduced motion is enabled. Use the same core outline for a simplified chart marker and the larger expressive scene poses.

Treat Tick as a companion who inhabits the interface. His usual perch is beside the wordmark. Give him a lightweight overlay above the active screen so he can hop between meaningful positions, such as the header, a newly checked row, and the chart endpoint. Keep one character visible at a time during travel. Choose anchors from visible content and return to a safe perch after the beat. Cancel travel if the route changes, the source scrolls away, or the app backgrounds. Let the overlay pass touches through and keep it clear of navigation, text, and controls. Keep the existing Account button, chart entry, and screen reader feedback as the functional controls. Tick's job is companionship and reaction.

Give Tick readable emotions that follow real events. He can perk up and hop after a saved check-in, bounce on a genuine milestone, and pause before an encouraging forward step on a quiet or difficult day. An undo or stock dip gets a brief steadying motion. Show curiosity on idle screens with a small occasional blink or shift. Avoid shame, urgency, or reactions that imply failure based on incomplete, offline, or loading data. Keep reactions brief and sparse and tie them to already computed progress. On Compete or account screens, limit Tick to a safe header perch or neutral transition so he never signals or reveals private progress there. Reduced motion uses still poses and the existing accessible feedback.

Use Duolingo as a reference for instant silhouette recognition, distinct reactions, and short moments of character acting. Give Tick his own poses, motion, expression, and role in the product. Use his weight shift, a blink, a tiny uphill step, and a firm two-foot landing for personality. Keep his behavior curious, supportive, and calm on a dip. [Duolingo's silhouette development](https://blog.duolingo.com/reshaping-duo/) · [Duolingo's character reactions](https://blog.duolingo.com/world-character-visemes/)

## The signature interaction

1. After a positive check-in **successfully saves**, show the completed checkbox immediately and play the existing confirmation. The check stays in the row for all input and accessibility workflows.
2. If the row and chart endpoint are visible, let Tick hop from his perch toward the completed row, notice the checkmark, and carry the moment toward the chart. Use one short uninterrupted motion and suppress the traveling cue when anchors are unavailable.
3. Move Tick along the actual stock transition while the number and chart update together. End at the committed point with a little two-foot landing. Begin with a 350–450 ms settling window.
4. When the chart is offscreen, confirm in the row and bring the chart to its committed value quietly. Keep the current scroll position. If a route changes or a second save arrives, cancel obsolete travel and retarget from the current displayed frame to the latest saved value.
5. Use a calm weight shift for a dip, undo, or correction. Save errors preserve the existing recovery UI. Background updates use regular chart transitions. Reduced motion goes directly to the committed state and keeps the existing accessible confirmation.

## Cutscenes

- **First use.** A check lands. Tick's chest mark lights briefly and he takes his first step on the line. Reveal the existing setup. Use the practice check-in to teach the interaction through movement.
- **Daily opening.** Tick steps onto the endpoint of a short plotted line. The scene opens into the app through the same curved join used on Home. Make the short intro preview a condensed version.
- **Perfect day and stock milestones.** Finish the row cue first. Give Tick a brief distinctive pose, then show the existing earned reward or title where applicable. Keep each scene's actual trigger and existing run and award rules.
- **Quit milestone.** Tick braces the near chain link and steadies himself as it releases. Preserve the objective name, reward, and existing scene priority.

Build these on the current scene durations, skip behavior, priority, resume and replay rules, and reduced-motion support. Keep routine actions usable while decorative motion is playing. Apply the same design to the existing preview routes for reviewers.

## Implementation order

1. Trace the Home check-in, existing chart animation, reduced motion, and scene triggers. Reuse the current theme, chart, SVG, motion, and Expo Router primitives. Draw Tick with a few vector paths and animate a small set of poses with transforms and opacity. Keep concept-board images as references.
2. Implement the shared visual primitives, then land a working **Home check-in → stock update → Progress** flow. Use the app's actual state and local saves. Verify this slice at compact phone size before expanding.
3. Apply the design to Plan, Goals, Compete, and secondary screens. Retain the existing product hierarchy, states, and entry points. Integrate Tick into the existing cutscenes and previews.
4. Keep the implementation lightweight with one visible Tick, one active companion cue, and one stock transition. Reuse the existing animation stack and existing color and spacing roles for errors, focus, disabled states, and selection.
5. Update `DESIGN.md` and project memory to describe what actually ships. Follow the repository release process for web and API changes.

## Acceptance checks

- A viewer recognizes Tick by the nose, feet, and peaked back at chart size and can explain how his climb connects the check-in to the price.
- Home and Progress clearly share the curved design. Plan, Goals, and Compete use it at a depth appropriate to the task. The first Home check-in is easy to find and reach without squeezing the chart or controls.
- Check that every page title and Account button sit in the header, the icon stays still with reduced motion, the Home stock views and list retain their behavior, and icon-only tabs remain identifiable with VoiceOver or keyboard focus.
- Verify that Tick can leave the header and settle at the active Home chart without duplicating or intercepting a tap. Test rapid saves, scroll away, tab switches, app backgrounding, and reduced motion during a hop. Show his positive, neutral, and steadying reactions in the implementation preview.
- Verify successful check-in, undo, failed save, rapid check-ins, passive price changes, navigation, chart scrubbing, long objectives, empty states, and missing or loading data. Check offline tracking and existing account, competition, and evidence flows against `PRODUCT.md`. Keep the existing scores, rewards, privacy, and data model.
- Verify 320- and 390-point mobile layouts, a wider web viewport, enlarged text, keyboard navigation, reduced motion, and both light and dark appearances. Check that touch targets reach 44 points and body text contrast reaches 4.5:1. Confirm at least one native run where available and report any gap.
- Run lint, typecheck, tests, and web export. Capture Home and Progress screenshots and a short clip of the check-in sequence. Report actual verification and any remaining release blocker.
