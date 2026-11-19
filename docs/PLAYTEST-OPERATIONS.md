# Habit Cash playtest operations

## Releases and access

Run [Deploy to Oracle](https://github.com/Luc307/Habit-Cash/actions/workflows/deploy-oracle.yml) on `main`. GitHub builds production and playtest from the same commit. Oracle installs both builds from one artifact. Confirm that the two release manifests contain that commit. The playtest keeps its own service and SQLite database across updates.

| Purpose | Link or setting |
| --- | --- |
| Test link | [Habit Cash Playtest](https://play.130-61-72-172.sslip.io/). Use the source links in the Reddit drafts. |
| Feedback | [Playtest feedback](https://play.130-61-72-172.sslip.io/playtest-feedback). Also available in Settings. |
| Owner dashboard | [Dashboard](https://play.130-61-72-172.sslip.io/api/analytics/playtest-dashboard). Username `luc`. The initial password is stored in Luc's local application data. GitHub stores only its digest in the `PLAYTEST_DASHBOARD_DIGEST` repository variable. |
| Previews | The dashboard links to the day-14 survey and sample bot activity. The survey preview uses the real screens and discards responses. |
| Verification | [Playtest manifest](https://play.130-61-72-172.sslip.io/oracle-release.json) and [API health](https://play.130-61-72-172.sslip.io/api/healthz). |

## Run the playtest

Use the [15 Reddit drafts](PLAYTEST-RECRUITING.md). Check the dashboard after the first few posts to confirm people can reach their first check-in. Written feedback is available from day one with optional sharing enabled. The survey has three questions and a final optional text field for general thoughts. It opens on return after 14 days for participants who opt in.

Wait 14 days from the last enrollment before interpreting complete windows. Compare source counts, first check-ins and week-two activity. Use **Last recorded step** to locate friction and survey answers to understand the reasons people report. Check **Tested versions** when the app changes during the study.
