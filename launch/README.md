# Habit Cash prelaunch

[Live landing page](https://tracker.130-61-72-172.sslip.io/launch/)

The landing page is informational. Signup and referral endpoints are disabled in this version.

## Archived experiment: bring one friend

[Robinhood's founder describes](https://sequoiacap.com/podcast/robinhood-ft-vlad-tenev-reinventing-finance-for-a-new-generation) how the waitlist rewarded people for inviting friends by moving them up the queue. Habit Cash gives the invitation a reason tied to the product: sign up, share your invite link, and get priority for a shared beta round if your friend joins. Solo signups stay eligible. There is no invented queue rank or countdown.

1. **Seed:** Start with five pairs who already want accountability. Ask what they track, how they check in now, and whether they mind sharing habit names. Send them the signup link with `?utm_source=direct`.
2. **Recruit:** Test two messages organically: “Compare progress while tracking different habits” and “See your habits move on a fictional stock chart.” Use a different `utm_source` per community. One relevant post or reply where allowed. No unsolicited DMs or repeated comments.
3. **Run a pilot:** Confirm addresses by email before scheduling. Invite referred pairs first, then fill open places from the solo list in signup order. Ask pairs to run a seven-day round and report where they stopped checking in.
4. **Review:** Record signups by source, signups with a valid referral, confirmed pairs, pairs who start a round, and pairs who both check in during the final two days. Hold paid ads until some pairs finish and you know why they stayed. Page visits and email delivery are not tracked in the current build.

## Reddit leads

| Community and thread | What people asked for | Angle |
| --- | --- | --- |
| [r/ProductivityApps: add friends](https://www.reddit.com/r/ProductivityApps/comments/1v3xmf4/app_like_habit_tracker_that_allows_you_to_add/) | Two friends track different habits; their current app pushes shared habits. | Each person keeps their own habit list. Compare relative progress in the same round. |
| [r/Accountabilibuddies: accountability buddies](https://www.reddit.com/r/Accountabilibuddies/comments/1wtuhsh/looking_for_habit_tracker_accountability_buddies/) | Wants a tracker where buddies can see each other's progress. | Learn what visibility they want. Habit Cash shares relative progress, not every private check-in. |
| [r/Habits: social or friends features](https://www.reddit.com/r/Habits/comments/1pz62n6/any_habit_tracker_apps_with_social_friends/) | A group considered Google Sheets to challenge friends; another commenter wanted gamification. | Test whether a short round with a fictional chart beats maintaining a spreadsheet. |
| [r/getdisciplined: friends trying to stick to habits](https://www.reddit.com/r/getdisciplined/comments/1rv2qz9/my_friend_group_found_the_dumbest_way_to_actually/) | Group says prior tools lost their appeal after two weeks. | Research only: ask what made the group ritual stick. Do not pitch over their project. |

These are research leads, not permission to advertise. Check current rules and thread status; where promotion is restricted or unclear, use an approved thread or ask moderators before sharing.

**Beta recruitment draft**

> My friend and I can keep each other accountable even when we’re working on completely different habits. Most trackers I tried made that awkward, so I’m building Habit Cash. You keep your own habit list, see your progress on a fictional stock chart, and compare progress in a short private round. Would you and a friend try a seven-day beta round? I’d like to know what you use today and what stops you from checking in. [Join the beta](https://tracker.130-61-72-172.sslip.io/launch/?utm_source=reddit).

Use the founder’s actual experience if the opening anecdote is not true. Alternate factual opener: “I’m building a tool for friends who want accountability even though they track different habits.”

**Instagram:** Make one short clip: log a habit, show the chart move, show a friend’s relative progress, end on “Bring a friend to beta.” Use an example run with fictional data. The supplied Instagram reference did not load during research.

## Oracle operations

Caddy proxies only `/launch/*` to `tracker-waitlist` on loopback port 3002. The Expo release and app API deploy separately. Upload the files under this directory listed in `deploy-oracle.sh` plus the deploy script to a temporary directory on Oracle, then run that script from the upload. Never put the SQLite file in a web root. For rollback, remove the launch routes from Caddy, validate and reload Caddy, then stop the waitlist service; retain the database.

The systemd state directory holds `/var/lib/tracker-waitlist/signups.sqlite`. It is separate from the app database and its backups. Keep any waitlist backup private. Use local administrative access for this query; do not publish or paste the output in chat:

```sql
SELECT a.email AS inviter, b.email AS friend, b.joined_at
FROM signups b JOIN signups a ON a.code = b.referred_by
ORDER BY b.joined_at;
```

Beta delivery is manual. Respond to removal requests by deleting the matching signup and clearing its code from other rows' `referred_by`. Close the waitlist and remove old contact records when the pilot no longer needs them. Move to an owned domain before broad promotion; keep this path redirecting to the new domain so existing invite links still work.


## Consent and recovery update

New signups require explicit invitation-email consent, stored with notice version 2026-11-06. Old rows with NULL consent are excluded from mailing until reconfirmed. Verify address ownership before sending invitations. Active records expire after 90 days; private backups use the separate waitlist job and have a 30-day off-server expiry target. Recovery must also replay subsequent email deletion/withdrawal requests. See [security and privacy operations](../docs/SECURITY-PRIVACY.md). Never include addresses in deployment logs or chat.
