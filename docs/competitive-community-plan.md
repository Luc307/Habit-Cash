# Community and Competitive plan

Status: implemented. The latest revision replaces challenge selection with one daily queue and introduces the ring overview and league sheet. See PRODUCT.md for the selected rules and docs/OPERATIONS.md for deployment and native build requirements.

## 1. Purpose

- **Community:** build consistency with a chosen group over several days.
- **Competitive:** enter a short, fair challenge against random opponents and climb leagues.

Players can join both modes at the same time. Only Competitive changes league rating.

## 2. Separate the modes

| Rule | Community | Competitive |
| --- | --- | --- |
| Players | Create a group or join with a code | Match with two random opponents |
| Duration | Existing 1–30 day rounds | Exactly 24 hours |
| Scoring | Existing percentage growth scoring | Shared challenge with a fixed target and scoring cap |
| Evidence | Keep current rules; optional evidence can come later | Photo evidence required |
| Rewards | Existing stock rewards and penalties | League rating and cosmetic badges |
| Main purpose | Accountability and connection | Fair competition and rank progression |

Rename the current Competitive page to Community. Keep its existing groups, history, rewards and active rounds intact.

## 3. Competitive match flow

1. Player opens Competitive and sees their league, rating progress and a Find match button.
2. Player chooses from a small set of photo-verifiable habit challenges and sees the rules before joining.
3. Matchmaking finds three players choosing the same challenge, preferably near the same rating.
4. When all three slots fill, the server starts the 24-hour match for everyone.
5. Players complete the challenge and submit evidence before the deadline.
6. A separate review window closes after the match. Disputes are resolved before results become final.
7. Accepted progress determines placement. The server updates rating and shows the result.

Use one active ranked match per player. Players can cancel while waiting. Never start a match with fewer than three players.

Show the exact finish time and remaining time. The server controls deadlines, including when players close the app or change device time.

## 4. Scoring and leagues

- Give everyone in a match the same target, evidence rules and maximum score.
- Count accepted progress only. Do not use personal stock value or arbitrary task counts.
- Allow equal placements. Do not use upload speed to break ties.
- Wins increase rating; losses can decrease rating and cause demotion.
- Apply rating changes once, only after evidence review finishes.
- Badges provide no bonuses or gameplay advantages.

Place the league overview at the top of Competitive. Show the current badge beside player names in both modes and on the account page. Keep league progression controls on Competitive.

Before implementation, define league names, rating thresholds, placement rewards and tie handling. Also define leaving, no submissions, disconnects and cancelled matches. App closure alone must not count as leaving.

## 5. Evidence and voting

Start with a small challenge catalogue. Each challenge needs clear examples of acceptable and unacceptable evidence. Exclude habits that photos cannot reasonably demonstrate or that require sensitive disclosure.

Recommended first version:

- Capture photos inside the app rather than choosing existing gallery photos.
- Use a fresh match-specific code or prompt in the photo where practical.
- Check for reused evidence across submissions.
- Let opponents vote valid or flag invalid, with a required reason for rejection.
- Treat opponent votes as review signals. Opponents must not be able to reject evidence by themselves.
- Send disputed evidence to an independent reviewer. Keep the result pending until resolved.
- Set a review deadline and a fair fallback before launch. Do not punish someone because another player ignores voting.

These measures reduce cheating; they cannot prove that a habit happened. Keep rewards cosmetic and avoid financial stakes.

Limit photos to match participants and authorised reviewers. Explain visibility before capture. Define reporting, deletion and retention rules before launch. Never require faces or identifying surroundings.

## 6. Delivery order

1. **Rename:** introduce Community naming without changing existing behaviour or losing data.
2. **Match foundation:** add separate ranked match data, queue, three-player matching, server deadlines and match screens.
3. **Evidence:** add private uploads, voting, independent dispute review and reporting.
4. **Leagues:** add rating, promotions, demotions and badges after scoring and review work reliably.
5. **Pilot:** test with a small group before opening ranked matchmaking broadly.

Keep existing Community records separate from ranked matches. Preserve existing accounts and progress. Plan photo storage and upload limits for the Oracle-hosted service.

## 7. Checks before release

- Existing Community rounds, history and rewards still work after the rename.
- Three simultaneous joins create one match; duplicate requests cannot create extra entries or rewards.
- All players receive the same challenge, start time and deadline.
- Late submissions, upload failures and reconnects follow clear rules.
- Ties, missing evidence, rejected evidence, unanswered votes and disputes produce predictable results.
- Two opponents cannot invalidate a player's evidence through votes alone.
- Rating changes happen once. Badges match the confirmed rating everywhere.
- Photos cannot be accessed by unrelated accounts.
- Both modes work together on supported mobile platforms.
- Run lint, typecheck and relevant app/server tests. Test the Oracle deployment before enabling ranked play.

## 8. Original decision checklist (resolved in PRODUCT.md)

1. Which challenges and photo requirements belong in the first release?
2. How are points awarded, ties handled and rating changes calculated?
3. Who reviews disputes, within what deadline, and what happens if review is unavailable?
4. What are the league names, thresholds and starting rating?
5. What happens when a player leaves or submits nothing?
6. How long are evidence photos kept?

Recommended scope: fixed challenges, three-player matches, 24 hours, cosmetic leagues, no seasons or extra rewards initially.
