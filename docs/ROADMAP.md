# App completion and launch roadmap


## 1. Finish the app

- [ X] **Intro:**
- [ X] **One-time introduction:**
- [X ] **Past dates:**
- [/ ] **Design:** good enough for now, not 100% satisfied
- [ ] **Competition:** real acc test
- [ ] **Stock change:** hover values of stock change depending on the zoom, not 100% consistent
- [ ] **local down:** stock change forward removes e.g a local down, it erases a bit of the past, plus the random stock changes is good that makes it look natural with the little ups and downs but today i saw an example where it was bad, in a really short period of time the share look weird and stuff.

## 2. Security, privacy, and operations

Start alongside app fixes; finish before public acquisition.

- [x] **Credentials:** replacement Oracle SSH and sudo access verified before revoking the tracked key; old-key login now fails. Key removed from the working tree/index and protected replacement stored outside Git. Private-repository access/history and five recent CI logs reviewed. Historical copies are revoked, not erased; no claim of misuse or exhaustive forensic review. See [evidence and operations](SECURITY-PRIVACY.md).
- [x] **Security review:** scoped review and regression tests completed; malformed-link decoder fixed, new passwords strengthened, request/log/upload safeguards added. SDK tooling audit findings remain documented without unsafe major overrides. See [evidence](SECURITY-PRIVACY.md). Original review scope: test account isolation on every API and photo endpoint; password hashing, session expiry/revocation, login throttling, upload size/type validation, malformed input, sync conflicts, retries, and abuse limits. Verify logs exclude passwords, tokens, private plans, and photo content. Recheck dependency findings rather than relying on old audit notes.
- [x] **Photo safety:** Account > Safety and privacy contains rules, reporting, blocking and data controls; private moderation queue/removal/suspension implemented. Luc Klein is the named operator. Escalation/appeal procedures documented; legal safeguarding review and a substitute operator remain public-launch gates. Original requirements: add content/user reporting, blocking, published content rules, a moderation queue, removal capability, and a named operator. Establish response and escalation procedures, including illegal content. Keep scoring disputes separate from safety reports. Apple and Google require appropriate UGC safeguards; private three-player sharing still needs assessment. [Apple](https://developer.apple.com/app-store/review/guidelines/#user-generated-content), [Google](https://support.google.com/googleplay/android-developer/answer/9876937/user-generated-content).
- [/] **Recovery:** private OCI app/waitlist uploads, downloaded network-isolated restores, integrity checks and expiry probes passed. Local backup/disk health enabled. Independent bucket lifecycle, alert topic/inbox delivery and expanded GitHub workflow access remain pending. Original requirements: finish private OCI off-server backups with limited permissions. Restore a downloaded backup into an isolated environment. Verify photo deletion, backup expiry, database integrity, rollback, disk alerts, and failure notifications. Include the separate waitlist database in the recovery plan.
- [/] **Legal and business:** technical notices, consent/retention and incident procedures prepared; business, publisher-account ownership, trader/tax/domain/processor-transfer decisions require Luc and qualified review. Intended market: worldwide. Original requirements: confirm publisher identity, developer account ownership, business/trader status, applicable registration, tax obligations, public contact details, support address, and an owned domain. Review privacy policy, terms, processor agreements, international transfers, retention, export/deletion requests, waitlist email consent, and breach response for intended launch countries.
- [/] **Young users:** child-friendly privacy guidance and photo protections implemented; no ads/analytics introduced. Minimum age, country-specific lawful bases/age assurance/parental consent and DPIA screening remain undecided. Original requirements: the product currently targets ages 14–20. Decide launch countries and age policy before adding analytics or ads. Review lawful bases, child-friendly explanations, consent where required, sensitive habit data, photo safety, and whether a data protection impact assessment is needed. EU parental-consent thresholds vary from 13 to 16 for relevant consent-based services; an age rating alone does not resolve this. [European Commission](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data/are-there-any-specific-safeguards-data-about-children_en).
- [-] **Ethical-hacker/plugin step:** explicitly excluded by Luc. No external engagement or penetration-testing plugin used; ordinary scoped hardening remains included.

Acceptance: credential rotation verified; no unresolved critical/high exploitable findings without an explicit release decision; working moderation and deletion; successful off-server restore; operator receives alerts. Security reduces risk; it cannot promise a hack-proof app.

## 3. Store readiness

- [ ] Confirm developer verification, signing ownership, Apple credentials, release identifiers, and current submission requirements in both consoles.
- [ ] Start Google closed testing early if required: personal accounts created after 13 November 2023 currently need at least 12 continuously opted-in testers for 14 days before applying for production access. Recruit extra testers to cover dropouts. Passing the duration does not automatically grant access. [Google requirements](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en).
- [ ] Install signed release candidates on physical devices. Verify offline restart, sync conflicts, import/export, camera, sharing, denied permissions, accessibility, upgrades, account deletion, and background push.
- [ ] Complete App Privacy and Data safety from actual signed builds and enabled server services. Apple requires in-app account deletion when accounts can be created; Google also requires an accessible web deletion pathway for covered apps. Existing routes need end-to-end verification. [Apple deletion](https://developer.apple.com/support/offering-account-deletion-in-your-app/), [Google deletion](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en).
- [ ] Prepare age/content ratings, support and privacy URLs, screenshots from current builds, reviewer credentials, and clear instructions for time-dependent three-player competition. Hide or restrict production developer controls appropriately.
- [ ] Resolve conflicting release scope: PRODUCT.md calls ads/remove-ads release requirements; RELEASE.md defers them. Recommendation: launch without ads or purchases, validate retention, then reassess monetization. Any later digital purchase needs a separate store-policy and implementation review.
- [ ] Reconcile outdated operations documentation with current competition rules, intro behavior, photo retention, and actual server behavior.
- [ ] Ads and purchase

Acceptance: checklist complete, review builds approved, support and incident response ready. Oracle deployment updates server/web; it does not replace a native build or store submission.

## 4. Marketing: evaluation of the nine ideas

These are experiments, not proven growth formulas. Success stories such as Robinhood, Calm, Locket, Dropbox, and Duolingo do not establish what will work for this app.

| Idea | Decision | First experiment and success measure |
| --- | --- | --- |
| 1. Landing page and prelaunch | Start now using the existing page. Move to an owned domain before broad outreach. | Compare accountability versus stock-chart messaging. Track source, confirmed signup, first completion, and day-seven return. Offer a shared beta round, not a fake queue. |
| 2. Store optimization | Prepare before submission; improve after enough traffic. “ASO 2.0” is a label, not a platform requirement. | Keep a clear brand plus relevant keyword, such as the existing “2027 Tracker: Daily Habits.” Check whether “2027” should remain the long-term brand. Test a recognizable icon at small size and three benefit-led screenshots: plan, complete, compare. Contrast is useful; copying Calm is not evidence. |
| 3. Founder content | Start during development. Target users, not only other developers. | Publish two useful clips weekly: real problem, short app demonstration, lesson from testing. Show failures honestly without exposing user data. Measure activated users from links, not views alone. |
| 4. Small creators | Pilot after beta users demonstrate value. | Research 50 relevant creators, contact 10 personally, learn from replies, then expand. Prefer student routines, study, fitness consistency, and accountability audiences. Offer beta access and honest feedback; premium does not exist yet. Never require praise. |
| 5. Referrals | Use a useful product action after value is experienced. | Offer “start a seven-day round with a friend” after several completions. One link, clear preview, no contact upload. Measure invited users who activate and return, not shares. Start without rewards; later test a cosmetic reward or genuinely useful feature. Never alter Elo for invitations. |
| 6. Retention | Treat as core product work before acquisition spending. | Test optional reminders after first success, quiet hours, frequency controls, and a private-by-default milestone card. Measure meaningful return and notification opt-outs. Do not add guilt, streak pressure, or more mechanics before understanding drop-off. |
| 7. Data | Collect the minimum that answers a decision. | Measure setup, first habit, first completion, meaningful day-one/day-seven/day-28 return, round participation, errors, and invite activation. Exclude habit names, photos, free text, and sensitive content. Define lawful basis, consent where needed, deletion, and retention before instrumentation. |
| 8. User community | Begin with one small opt-in beta group. | Run weekly feedback prompts, offer direct support, interview people who stop using the app. Avoid exposing phone numbers or grouping minors with strangers without safeguards. Feature users only with permission. Measure useful feedback and retention, not message volume. |
| 9. UGC-style creative | Start with organic demonstrations; defer paid amplification. | Test three concepts: different habits with one friend, seven-day progress, fictional chart movement. Organic describes unpaid distribution; paid distribution is advertising. Get explicit reuse rights before promoting creator/user clips. Compare cost per retained activated user when paid tests begin. |

Apple and Google currently limit app names to 30 characters. Use their native listing experiments when traffic can support meaningful comparisons; small samples justify interviews, not confident A/B-test claims. [Apple product pages](https://developer.apple.com/app-store/product-page/), [Apple optimization](https://developer.apple.com/app-store/product-page-optimization/), [Google listing setup](https://support.google.com/googleplay/android-developer/answer/9859152?hl=en), [Google experiments](https://support.google.com/googleplay/android-developer/answer/12053285?hl=en).

Reddit: research r/ProductivityApps, r/Habits, r/Accountabilibuddies, and r/getdisciplined; check each community's current rules before posting. Participate usefully and disclose that you are the developer. No unsolicited bulk messages, repeated pitches, or manipulated engagement. [Reddit spam rules](https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam).

Creator gifts and free access can create disclosure obligations when endorsements follow. Ask for clear disclosures, including gifted access, and obtain separate agreement for paid posts or reuse. Apply local rules for target markets; FTC guidance is relevant to US-facing campaigns. Do not reward positive store reviews. [FTC guidance](https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking).

## 5. Measurement and launch decisions

Define activation as first habit/task created and first genuine completion. Define retention as a meaningful tracking action on the measured day, not merely an app open. Report cohorts by signup week and acquisition source, with actual numerator and denominator. Distinguish personal tracking retention from competition participation.

Review weekly: activation, first-session failures, day-one/day-seven/day-28 retention, sync/upload errors, completed rounds, reports, support themes, referral activation, and acquisition cost where applicable. Interview at least three inactive users before choosing the next major feature.

Initial planning targets, not industry benchmarks: at least 8 of 10 observed users complete setup and their first action without help; zero known data-loss/account-isolation defects; at least 10 of the first 30 activated beta users perform a tracking action on day seven. This small cohort provides a direction, not statistical proof. Inspect whether retained use actually helps users and repeat across cohorts before increasing spend.

Run paid experiments only after repeatable activation, improving retention, moderation readiness, and a capped budget with an agreed stop rule. Without revenue, acquisition cost is a learning expense; there is no proven profitable cost ceiling yet.

## 6. Suggested sequence

Timing is provisional, dependent on defects, native device access, moderation work, and store review.

1. **Week 1:** rotate credentials, agree intro/history behavior, finish core design, settle launch age/market and monetization scope. Keep light founder content running.
2. **Weeks 2–3:** fix and verify core flows; add moderation/blocking; complete backup recovery and security review. Observe five users. Prepare signed beta builds and disclosures.
3. **Weeks 3–5:** run the 20–30-person beta and required Google test. Fix the largest activation and retention problems. Test messaging and a small creator pilot once safe.
4. **After release gates pass:** submit final builds, then soft launch to the waitlist in manageable batches. Watch support, moderation, errors, and cohorts before expanding invitations.
5. **After stable retained use:** expand creator outreach and useful referrals; test reusable UGC creative. Add paid spend only with an explicit budget and stop rule.

Luc owns market, business, pricing, developer accounts, and launch decisions. Engineering owns implementation and technical evidence. Assign a real moderation/support operator and obtain legal review for unresolved privacy/business questions before public launch.

For every code release: run lint, typecheck, focused tests, server build and web export where affected; deploy applicable changes to Oracle with backup and health checks. Verify native changes in signed builds separately. This roadmap alone changes no runtime behavior and needs no production deployment.
