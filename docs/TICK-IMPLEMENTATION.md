# Tick companion implementation

Tick is the small orange companion who lives beside the Habit Cash wordmark. He makes a real action feel seen, shows what changed in the fictional stock chart, and helps the user find a manageable next step after a break. His relationship with the user grows through recognizable reactions and shared history.

Luc approved the interactive storyboard. The [current design](../DESIGN.md) is the layout baseline. Commit `b509356` preserves the selected Tick artwork at `docs/design-references/tick-character.png`. The motion uses the current chart and save flow. The playtest experiment below is a proposal.

## What to learn from Duolingo

| Published pattern | Application to Habit Cash |
| --- | --- |
| Duolingo tested extending a streak with one lesson, independently of the daily goal. Day 14 retention rose 3.3% relative, while fewer learners reached their full daily goal. [Streak experiment](https://blog.duolingo.com/improving-the-streak/) | Give the first completed habit its own satisfying beat. Make one achievable habit the invitation after a gap. Measure both returns and follow-through across the full plan. |
| Duolingo’s Weekend Amulet experiment reported a 4% higher likelihood of returning a week later. [Weekend experiment](https://blog.duolingo.com/how-streaks-keep-duolingo-learners-committed-to-their-language-goals/) | Make the comeback warm and easy. Keep existing scoring and show one action available today. Test whether people actually resume after a missed planned day. |
| Duolingo refined Duo’s silhouette and used animation to tell the story of streak milestones. [Character design](https://blog.duolingo.com/reshaping-duo/) · [Milestone animation](https://blog.duolingo.com/streak-milestone-design-animation/) | Give Tick the same peaked outline from tiny icon to full pose. Give recurring moments their own short physical beats, with bigger acting reserved for earned milestones. |

The published retention results concern streak mechanics. Whether Tick himself improves follow-through is a Habit Cash playtest question. Finch already uses goal completion to power a pet’s adventures. Tick’s distinct role is to travel through the real interface and make the user’s own progress visible. [Finch’s companion loop](https://finchcare.com/about-finch)

## How Tick comes to life

Use the selected orange artwork from commit `b509356`. Keep the peaked back, stubby feet, and pale-blue chest check. Start with a small header icon, a simplified chart marker, and four larger poses built from the same outline. Give Tick a curious glance, a reach, a steady brace, and a two-foot landing. Add short lines only when they help the user act or understand a result.

Tick acts on a layer above the working interface. He can hop off the wordmark, carry an echo of the checkmark, grab the end of the chart, and briefly pull a visual accent into place. Keep the real checkbox, chart scale, and controls anchored. During chart scrubbing, the user moves the selection as usual and Tick rides along. Later playtests can try dragging Tick on the chart as another way to scrub, with the existing accessible chart controls available.

| Moment | What the user sees |
| --- | --- |
| First use | Tick’s chest check lights up and he takes his first step. The existing fictional practice check-in teaches his signature movement. |
| First positive check-in today | Once the local save succeeds, the real row confirms. If both anchors are visible, Tick hops toward the row, catches its checkmark echo, and rides the stock line as the signed value updates. Start with the current 680 ms stock settle and fit the gesture to that transition. |
| Another check-in | Give immediate row feedback. Tick gives a smaller acknowledgment when visible. Rapid saves retarget the current stock transition to the latest committed value. |
| Return after a missed planned habit | Reuse the existing Home return eligibility and its brief message slot. Tick takes a small forward step beside “One habit is enough to get going again.” Offer an eligible habit already due today through its normal row. |
| Undo, relapse, passive dip, or sync correction | The real value settles. An explicit local undo or relapse can get a brief steadying pose. Passive movement uses the regular chart update. |
| Earned milestone | Use the existing celebration trigger. Tick lands with both feet on a milestone, or braces for the existing Quit chain release. Let the reward be the focus. |
| Quiet, loading, or shared screen | Rest at the header. An occasional glance is enough on active Home. Account and Compete use a neutral perch. |

## User-facing progress insight

Progress shows one weekly insight for a recurring habit, using its actual planned and completed dates in the saved planning time zone. Users can see the dates beneath the count and open the existing habit editor to adjust the schedule.

Compute the insight on-device from eligible past days. Account for schedule edits, rest days, and undone check-ins. Wait for sufficient known history and omit the insight when the denominator is uncertain. Label the figures as logged activity. Tick can explain the pattern and offer one small next step. Keep that suggestion optional and leave the edit to the user.

## Implementation sequence

1. **Home vertical slice.** Trace successful save and confirmation in `src/app/(tabs)/index.tsx`, [stock rendering](../src/components/home-stock.tsx), and [motion utilities](../src/components/motion.tsx) again on the implementation branch. Use the committed local save signal to trigger Tick. Scope the companion layer to the active screen. Measure the visible row and chart anchors when a cue starts. Show one Tick and one stock transition at a time. Use the planning day and existing return logic to limit repeated prompts and the full signature beat.
2. **Performance and access.** Reuse the existing SVG and transform/opacity animation paths. Animate the overlay independently of the list. Keep one active cue, avoid continuous idle loops, and stop work when unfocused or backgrounded. If an anchor disappears, leave the scroll position alone and continue with row feedback and the committed chart. Keep the companion pass-through and its decorative poses out of accessibility focus. Reduced motion uses still poses and immediate data updates. Meaningful text remains readable and announced through the existing accessibility path.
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
