# Tick companion implementation

Tick is the small orange companion who lives beside the Habit Cash wordmark. He makes a real action feel seen, shows what changed in the fictional stock chart, and helps the user find a manageable next step after a break. His relationship with the user grows through recognizable reactions and shared history.

Luc approved the interactive storyboard. The [current design](../DESIGN.md) is the layout baseline. Commit `b509356` preserves the selected Tick artwork at `docs/design-references/tick-character.png`. The motion uses the current chart and save flow. The playtest experiment below is a proposal.

## Layer 4 interaction map

Layer 4 is the orange Tick above the working interface. Each interaction has a trigger and a clear handoff. The proposed interactions for Plan, Goals, and Compete are future additions.

| Screen or event | Trigger and response |
| --- | --- |
| Return opening | After more than three minutes away, Tick hops along the opening wave. Skip or the end returns control to Home. |
| First-use introduction | Tick catches the fictional checkmark and climbs the chart. He watches the first habit setup, then reacts to the practice check-in. Start tracking saves the habit and opens Home. |
| Home header | Tick perches by the wordmark. The perch hides while the same character appears in a scene. |
| Home after a missed planned day | Show the warm pose beside the five-second comeback message. Keep today’s eligible actions available in the normal list. |
| Home check-in | After a successful save for today, Tick catches the checkmark and climbs from the real before price to the real after price. First save lasts 2.85 seconds, repeats 1.92 seconds, and a combined reward lasts 3.9 seconds. Continue returns to the list. |
| Home undo or relapse | Use the steady pose after the saved correction. Let the updated row and chart communicate the result. |
| Perfect day, stock milestone, Quit milestone | Combine Perfect day and stock milestones with the triggering Home check-in when available. Standalone scenes show the earned result. For Quit, Tick braces as the chain releases beside the objective and reward. |
| Progress Daily progress | With sufficient elapsed history, Tick appears beside one plan-versus-check-in insight. Edit habit opens the existing editor. |
| Progress chart and Stock detail | Tick follows the user’s selected chart point during inspection. The normal price and date show alongside him. He leaves the plot when selection clears. |
| Plan and editor | Keep the header perch. Future beat: after the first objective created in Plan saves, Tick nods once from the perch while the new row appears. |
| Goals and goal detail | Keep the header perch. Future beat: when a saved amount first reaches its target, Tick lands beside the filled meter once. Keep the target and value readable. |
| Community and Ranked | Keep the header perch. Future beat: on the user’s first successfully started Community round, Tick takes one step beside the stage label. Keep roster, code and Ranked results visible. |
| Account and Safety and privacy | Keep Tick still on the Account perch. The privacy document, consent, destructive confirmations, and errors stay focused on their controls and copy. |
| Preview routes and shortcuts | Intro Preview and Introduction Preview use temporary scenes. Shift+C, Shift+M, and Shift+Q rehearse celebrations without writing progress. |

A failed save, a background sync, and passive stock movement leave Tick at rest. Keep routine scenes interruptible. Reduced motion uses still poses and keeps routine check-ins on Home.

## What to learn from Duolingo

| Published pattern | Application to Habit Cash |
| --- | --- |
| Duolingo tested extending a streak with one lesson, independently of the daily goal. Day 14 retention rose 3.3% relative, while fewer learners reached their full daily goal. [Streak experiment](https://blog.duolingo.com/improving-the-streak/) | Give the first completed habit its own satisfying beat. Make one achievable habit the invitation after a gap. Measure both returns and follow-through across the full plan. |
| Duolingo’s Weekend Amulet experiment reported a 4% higher likelihood of returning a week later. [Weekend experiment](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals/) | Make the comeback warm and easy. Keep existing scoring and show one action available today. Test whether people actually resume after a missed planned day. |
| Duolingo refined Duo’s silhouette and used animation to tell the story of streak milestones. [Character design](https://blog.duolingo.com/reshaping-duo/) · [Milestone animation](https://blog.duolingo.com/streak-milestone-design-animation/) | Give Tick the same peaked outline from tiny icon to full pose. Give recurring moments their own short physical beats, with bigger acting reserved for earned milestones. |

The published retention results concern streak mechanics. Whether Tick himself improves follow-through is a Habit Cash playtest question. Finch already uses goal completion to power a pet’s adventures. Tick’s distinct role is to travel through the real interface and make the user’s own progress visible. [Finch’s companion loop](https://finchcare.com/about-finch)

## How Tick comes to life

Use the selected orange artwork from commit `b509356`. Keep the peaked back, stubby feet, and pale-blue chest check. Start with a small header icon, a simplified chart marker, and four larger poses built from the same outline. Give Tick a curious glance, a reach, a steady brace, and a two-foot landing. Add short lines only when they help the user act or understand a result.

Tick acts on a layer above the working interface. He visits a habit after a missed day and takes the screen for a successful check-in. Keep the real checkbox, chart scale, and controls anchored. During chart scrubbing, the user moves the selection as usual and Tick rides along.

| Moment | What the user sees |
| --- | --- |
| First use | Tick’s chest check lights up and he takes his first step. The existing fictional practice check-in teaches his signature movement. |
| First check-in today | Once the local save succeeds, the row confirms. A 2.85-second scene gives Tick room to notice and catch the checkmark echo, climb with the stock gain, and settle on the result. |
| Another check-in | Replay the same motion in 1.92 seconds. Continue is available from the start. |
| Return after a missed planned habit | Reuse the existing Home return eligibility and its brief message slot. Tick takes a small forward step beside “One habit is enough to get going again.” Offer an eligible habit already due today through its normal row. |
| Undo, relapse, passive dip, or sync correction | The real value settles. An explicit local undo or relapse can get a brief steadying pose. Passive movement uses the regular chart update. |
| Earned milestone | A Home check-in that earns a stock milestone or Perfect day combines both events in one 3.9-second scene. A Quit milestone keeps its own chain release. |
| Quiet, loading, or shared screen | Rest at the header. An occasional glance is enough on active Home. Account and Compete use a neutral perch. |

## User-facing progress insight

Progress shows one weekly insight for a recurring habit, using its actual planned and completed dates in the saved planning time zone. Users can see the dates beneath the count and open the existing habit editor to adjust the schedule.

Compute the insight on-device from eligible past days. Account for schedule edits, rest days, and undone check-ins. Wait for sufficient known history and omit the insight when the denominator is uncertain. Label the figures as logged activity. Tick can explain the pattern and offer one small next step. Keep that suggestion optional and leave the edit to the user.

## Implementation sequence

1. **Home vertical slice.** Save and confirm the checkbox immediately. Use the committed stock value and the gain credited to that check-in in the [check-in scene](../src/components/tick-check-in.tsx). Use the same celebration queue for routine check-ins and earned outcomes.
2. **Performance and access.** Animate a single vector Tick over the scene using one timeline. Retain scroll position underneath. Continue dismisses the scene immediately. Reduced motion keeps routine saves on Home and uses still poses for rewards. The saved habit and stock outcome remain readable.
3. **Extend after the slice.** Reuse the [Progress stock screen](../src/app/stock.tsx), [first-use cutscene](../src/components/first-use-cutscene.tsx), and [celebration coordinator](../src/components/progress-celebration.tsx). Add scrubbing and earned scenes first, then try the weekly insight. Preserve existing save, score, sync, competition, and replay rules. Check the installed Expo SDK and versioned docs before changing framework APIs.

Keep each moment useful in isolation. A header-only treatment is a low-cost visual preview. Contextual movement and comeback support are the proposed first release because they give Tick something meaningful to do. Persistent interactions and weekly coaching need a later playtest once the core loop is understood.

## How we tell whether it works

- **Observe comprehension and recall.** After one check-in, ask what changed and why. After another task, ask users to describe or recognize Tick without prompting. Watch whether the animation distracts from the next check-in. Ask users returning after a missed day whether the cue felt welcoming, neutral, or pressuring.
- **Measure follow-through in playtest.** Compare the current experience with the Tick experience on otherwise identical screens. Assign a stable variant per consenting playtest installation and analyze by assignment. Primary measure is the share of eligible installations that log a scheduled habit within two planning days after their first missed planned day. Define a missed day as an elapsed planning day with an eligible planned habit and no saved scheduled-habit completion. Use only installations with a complete observable window for reporting. Secondary measures are days with a saved scheduled habit in the first 14 days, full-plan completion, and Day 14 retention. Include failure rate and time to confirm as guardrails. With a small cohort, report counts and uncertainty and use the feedback to iterate.
- **Extend analytics only as needed.** Reuse opt-in [event definitions](../src/domain/analytics.ts), [collection](../src/data/analytics.ts), and the [playtest dashboard workflow](PLAYTEST-OPERATIONS.md). Existing app opens and check-in events support basic retention and activity. A proposed coarse day summary supplies missed-day eligibility, scheduled-habit follow-through, and full-plan completion without sending objective names, schedules, raw stock values, or notes. Record experiment assignment and one exposure per scene per planning day to diagnose delivery. Keep opt-out behavior and exclude rehearsals, demos, and QA. Review event support and retention with the analytics pipeline before instrumenting.

## Acceptance before rollout

- Show one recognizable Tick from icon through full pose. Users can explain the link from their saved check-in to the chart.
- Verify saved, failed, offline, rapid, and undone check-ins. Exercise scroll-away, tab changes, backgrounding, chart scrubbing, and reduced motion during a cue. Verify existing intro and celebration priority. Confirm that users can act as soon as the screen is ready.
- Compare check-in response and animation smoothness against the current build on a modest Android device, iOS, and mobile web. Inspect compact phones, enlarged text, screen readers, and web keyboard navigation. Verify touch targets and contrast.
- Review the playtest behavior and qualitative feedback before expanding Tick into more surfaces. Follow the repository’s lint, typecheck, tests, and web export checks for code changes.

## Web preview

After completing setup, press Shift+M to replay the stock milestone. Shift+C and Shift+Q replay Perfect day and Quit. The previews use temporary state.
