# Habit Cash character and motion design

**Status:** Concept ready for prototyping. The visual direction, character name, palette, and timings are starting points for Luc's review.

For implementation, start with the [redesign prompt](HABIT-CASH-REDESIGN-PROMPT.md). It carries the later character and layout decisions. Use this earlier brief for scene context and motion references.

**Product premise:** Habit Cash turns daily follow-through into a fictional stock price you can watch move.

**Signature interaction:** A successful check-in sends a mark into the end of the actual stock line. Tick, the character who lives at that endpoint, catches the mark and rides the line to its new value. The checkbox, chart, and number tell one story in one motion.

## Tick

Tick is a small, capable route guide who maps the user's fictional stock run. He likes seeing where the line goes next. His humor is physical and understated. He plants both feet before an uphill move, catches a checkmark like a baton, and steadies himself when the line dips. He reacts to an event once, then gets out of the way.

| Detail | Art direction |
| --- | --- |
| Full silhouette | Wide, rounded lozenge head, compact work jacket, two short legs, oversized trail shoes. One corner of the head has a small diagonal cut, like an angled chart segment. |
| Face | Two dark eyes, one movable brow, a short mouth. The eye direction anticipates where the line goes. Use posture and timing for most of the expression. |
| Identifying detail | Persimmon soles, visible when he steps or lands. The brighter face and angled corner carry recognition without the shoes. |
| Construction | Flat color fills, broad rounded planes, a few large joints. Start with front, three-quarter, and side poses. Include a silhouette pass before refining the face. |
| Chart scale | At roughly 12–16 points, draw the angled marker alone. At roughly 24–32 points, add the eyes if legible. Use the full character for authored moments where his hands and feet matter. |
| Personality | Curious at rest, focused when working, quietly delighted by a gain, steady on a dip. Use neutral language and body language around missed habits, corrections, and ended runs. |

The marker is Tick's head in its simplest form. In a scene, the jacket and legs unfold around that same shape. Keep the anchor at his feet on the plotted point whenever he is standing on the chart. The numeral and curve still carry the data, so the character can stay decorative for assistive technology.

## Shared screen composition

Use one asymmetric curve to join a colored header plane and an opaque working surface. At phone width, start with a 32-point height difference across the join. Let the curve flatten naturally on wide screens. Keep the silhouette recognizably the same throughout the app. Its geometry is decorative outside the actual chart. In Home and Progress, the plotted line follows the stock data exactly.

| Surface | How the system appears |
| --- | --- |
| Home | Lead with the current stock value and live line. Put the first check-in within easy reach on a small phone. Keep the gain attribution and date controls. |
| Plan | Let the seam frame the heading and create action. Give filters, objective rows, and edit actions an uninterrupted reading surface. |
| Progress | Let the stock chart occupy the available width. During scrubbing, Tick follows the selected sample and the label reports that sample. On release, restore the existing selection behavior. |
| Goals | Use Tick as a position marker only when the UI shows a real stock milestone metric. Keep personal goals, weekly check-ins, and manually tracked euros legible as separate measures. |
| Compete | Use the same header and seam around Community and Ranked. Match data and evidence take precedence. Personal stock stays private. |
| Account, settings, support, legal | Keep the same typography and spacing. Use a shallow header where it helps orientation. Favor scanability on forms and long documents. |

Keep one bold surface and one working surface per screen. Use layers where they explain structure, such as the header-to-content join or a confirmation sheet. Keep menus, keyboard focus, and scroll targets stable while the surrounding artwork moves.

## Palette and type

Prototype with **Night Ink #141E3D**, **Cool Blue #D7EFFF**, and **Persimmon #FF5C34**. Use ink for the hero or dark canvas, cool blue for the reading surface and Tick's face, and persimmon for the soles and short accents on ink. Use ink for text on blue or persimmon. Small text on blue uses ink. Positive and negative values always carry signs and labels. Test **Plum Noir #351E28**, **Cool Blue #D7EFFF**, and **Wasabi #E9F056** on the same composition as the alternate. This comparison should isolate palette from layout. The roles and exact assignments are proposed for Habit Cash. [Pinterest Palette 2026](https://business.pinterest.com/uk/pinterest-palette/)

Use one expressive face for headlines and tabular stock numerals, with a plain UI sans for row labels and forms. Start the prototype with Space Grotesk for display and the platform sans for controls. Let headline scale and the asymmetric join carry the identity across light and dark appearances.

## Motion cues

| Trigger | Choreography | Starting timing |
| --- | --- | --- |
| Successful positive check-in on Home | Show the saved check first. Give a thin traveling mark a clear path to the chart when both endpoints are visible. Move Tick and the price together from the current displayed frame to the committed result. | Check 100 ms, handoff 120–180 ms, chart and price settle 350–450 ms. |
| Successful check-in with chart offscreen | Confirm at the row. Bring the chart to its correct value quietly. Keep the current scroll position. | Row cue 100–160 ms. |
| Undo, passive dip, correction, or relapse | Update from the actual result. Tick shifts his weight and settles. Keep the existing undo and relapse feedback and announcements. | 180–300 ms. |
| Rapid check-ins or route change | Retarget any running transition from its displayed frame to the latest committed stock. Cancel the traveling mark when its source leaves the screen. | One active stock transition. |
| Tab change | Keep the tab and scroll behavior. Let the seam and content trade focus with a short fade and slight rise on entry. | 150–220 ms when motion is enabled. |
| Reduced motion | Render the final value and state immediately for ordinary actions. Use the existing reduced-motion path for scenes. | No spatial travel for ordinary actions. |

Run the signature cue once for the successful save that caused it. Derive the result from the existing store and chart, including corrections and offline saves. Keep success feedback distinct from background sync and passive price movement. Use the current controls and accessibility announcements as the primary feedback.

## Cutscenes

| Scene | Storyboard | Existing trigger |
| --- | --- | --- |
| First use | A checkmark lands on a still line. The endpoint becomes Tick's head, his jacket and shoes unfold, and he takes one step along the line. Reveal the existing first-habit setup. The practice check-in gives the user their first look at the catch-and-ride interaction. | First-use introduction and existing preview. |
| Daily opening | A short curve enters. Tick steps onto its endpoint, looks toward the working surface, and the seam opens onto the app. Build toward the existing full intro timing and let the short preview keep an abbreviated composition. | Existing session intro eligibility, skip, and resume behavior. |
| Perfect day or new stock milestone | Complete the row and stock cue first. Tick catches the final mark, lands in a stable pose, and reveals the actual earned milestone or title. Give Perfect day and milestones distinct poses within the same animation vocabulary. | Existing celebration eligibility and timing. |
| Quit milestone | Keep the existing link release and earned reward. Tick braces the near link, then relaxes when it releases. Preserve the objective name, reward, and scene priority. | Existing Quit milestone celebration. |

Keep the current skip, dismissal, reduced-motion, and preview behavior. Treat the existing scene durations as the timing budget. Use the current celebration coordinator so scenes respect the same replay and award rules. Character art needs no narration, camera movement, or background video to tell these beats.

## Prototype handoff

1. Start with a model sheet for Tick and two interactive phone layouts of the same Home → check-in → Progress flow. In one, the chart sits above the list and the seam opens into it. In the other, check-ins lead and a compact stock rail is attached to the seam. Keep the fixture, character, and rewards identical so layout differences are visible.
2. Show Luc a still for each option and a short motion capture of the same successful check-in. Include one reduced-motion capture and one sample daily intro beat. Compare the palettes as a secondary pass on the same layout.
3. For product integration after review, start with [Home stock](../src/components/home-stock.tsx), [charts](../src/components/charts.tsx), the [shared screen and controls](../src/components/ui.tsx), [theme](../src/components/theme.ts), and [motion](../src/components/motion.tsx). Map scenes onto [first-use](../src/components/first-use-cutscene.tsx), [session intro](../src/components/session-intro.tsx), and [celebrations](../src/components/progress-celebration.tsx). Check the current branch and SDK before coding.
4. Use the existing cross-platform drawing and animation primitives for the first prototype. Author a small reusable pose set. Animate transforms and opacity through the existing paths where possible and reuse the existing stock interpolation for the chart. Consider another runtime only if the approved character needs motion the prototype cannot express.

### Review checks

- A viewer can identify Tick from the full silhouette and recognize the small marker as the same character after seeing one scene.
- A first-time viewer can point to the check-in and explain why the line moved after watching once.
- Check-in, undo, date navigation, and access to Progress work while a cue is active. A failed save shows the existing error and leaves the stock cue idle.
- Test at 320 and 390 points wide, with larger text, dark and light appearance, reduced motion, keyboard navigation on web, and a native device. Use 44-point minimum touch targets and verify body contrast at 4.5:1 or higher.
- Before integration, confirm layout, silhouette, and palette with Luc. Before release, verify the existing local-first, scoring, competition, and cutscene behavior against [PRODUCT.md](../PRODUCT.md).

## Reference principles

- The supplied app collage informs the asymmetric join and layering between a colored area and a clear reading surface.
- Duolingo's character work shows the value of a recognizable silhouette at small sizes and reactions authored for specific events. Tick's chart role, silhouette, and poses derive from Habit Cash's own interaction. [Reshaping Duo](https://blog.duolingo.com/reshaping-duo/) · [How Duolingo animates its characters](https://blog.duolingo.com/world-character-visemes/)
