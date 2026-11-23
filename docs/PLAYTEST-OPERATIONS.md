# Habit Cash playtest operations

## Releases and access

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. GitHub builds production and playtest from the same commit. Oracle installs both builds from one artifact. Confirm that the two release manifests contain that commit. The playtest keeps its own service and SQLite database across updates.

| Purpose | Link or setting |
| --- | --- |
| Test link | [Habit Cash Playtest](https://play.130-61-72-172.sslip.io/). Use the source links in the recruitment shortlist. |
| Feedback | [Playtest feedback](https://play.130-61-72-172.sslip.io/playtest-feedback). Also available in Settings. |
| Owner dashboard | [Dashboard](https://play.130-61-72-172.sslip.io/api/analytics/playtest-dashboard). Username `luc`. The initial password is stored in Luc's local application data. GitHub stores only its digest in the `PLAYTEST_DASHBOARD_DIGEST` repository variable. |
| Previews | The dashboard links to the day-14 survey and sample bot activity. The survey preview uses the real screens and discards responses. |
| Verification | [Playtest manifest](https://play.130-61-72-172.sslip.io/oracle-release.json) and [API health](https://play.130-61-72-172.sslip.io/api/healthz). |

## Run the playtest

Start with the [recruitment shortlist](PLAYTEST-RECRUITING.md#first-recruitment-wave). Check the dashboard after the first invitations to confirm participants can reach their first check-in. Written feedback is available from day one with optional sharing enabled. The survey has three questions and a final optional text field for general thoughts. It opens in the browser when a participant returns after 14 days with sharing still enabled.

### Measure the first wave

1. Record the public post URL, source tag, first public visibility in UTC, and release commit for each channel. Confirm the public post and its tagged link in a signed-out browser. Keep a baseline of aggregate counts before sharing the new links. Keep snapshots private and omit raw feedback from them.
2. Record the first observed enrollment date and close the reporting window at a stated UTC cutoff. For final 14-day rates, use **Completed 14-day windows** and wait at least 14 days after the last enrollment included in the wave. Check **Tested versions** and record each deployed commit and deployment time. The dashboard aggregates sources and versions independently, so report mixed exposure if a release changes during the wave.
3. Limit reporting to the wave's verified source tags. Exclude internal or QA sources, known test data, simulated opponents and previews. An opt-in counts one browser installation. Browser changes or storage resets can create duplicates, and people who decline sharing are outside the measured group. Treat unexplained activity as unverified if there is evidence that it might be automated.
4. Record counts and denominators for each source using the definitions below. Keep the date of each dashboard snapshot. Early funnel reads are provisional.

| Measure | Count and denominator |
| --- | --- |
| Measured participation | Opt-in browser installations by source, with the number whose 14-day window has elapsed. Total visitors and distinct people are unavailable. |
| First successful check-in | Installations with a saved habit or task check-in in the first 14 days / measured installations with complete windows. The practice check-in is excluded. |
| Week-two return | Installations with a recorded event at least 7 days and less than 14 days after enrollment / measured installations with complete windows. Opening the app can count. |
| Last recorded step | Installations per last tracked action / measured installations with complete windows. Include installations without a tracked step. Compare intro completion, habit or task creation, and first check-in for possible friction. |
| Day-14 survey | Submitted surveys / measured installations with complete windows. Use submitted surveys as the denominator for each question. Record the response cutoff. |
| Day-one and later written feedback | Count submissions reviewed per source and build. Note that the dashboard lists the latest 100. Multiple submissions may come from one installation. |

For each candidate improvement, record the affected step, the observed count and denominator, and the feedback that supports the proposed cause. Reproduce reported bugs before fixing them. Prioritize repeated problems and confirmed blockers. Check the same measure in the next wave. Leave the reason undetermined when the only evidence is a last recorded step.

### Publisher summary template

Fill this in after the cohort matures and the numbers are verified. Keep the aggregate evidence privately available for review. Use participant quotes only with explicit permission for publisher use.

> **Habit Cash browser playtest**
>
> **Enrollment and measurement period (UTC)** [start, end, snapshot time]
>
> **Sources and versions** [verified posts, source tags, release commits and deployment dates]
>
> **Participation** [n measured opt-in browser installations, n with a complete 14-day window]
>
> **First check-in** [n/N] recorded a successful habit or task check-in within 14 days.
>
> **Week-two return** [n/N] recorded activity in week two.
>
> **Where participants stopped** [step, n/N, supporting feedback if available]
>
> **Feedback** [surveys received / eligible installations, written feedback submissions reviewed, themes]
>
> **Product response** [confirmed issue, change made or proposed, release or open item, follow-up measure]
>
> **Limits** [self-selection, opt-in browser installations as a proxy for people, repeat-device risk, source and version coverage, survey response bias]
>
> **Evidence and permissions** [date of private aggregate snapshot, release manifest references, quote permission status]
