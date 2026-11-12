# Habit Cash roadmap

**Goal** — Help people build routines, keep them coming back, and earn a profit.

Start store enrollment early. Clear privacy and safety checks before external testing.

## 1. Oracle and backend

- [x] Deploy the web app, API, and waitlist to Oracle.
- [x] Restore both databases from private Oracle backups.
- [x] Verify the production HTTPS endpoint for signed release candidates. Luc deferred the owned-domain move and waitlist promotion. Preserve the current API when a new hostname is added.
- [x] Confirm admin MFA and private secrets. Luc declined an Oracle budget alert.
- [x] Restrict SSH to OCI Bastion. Verify public port 22 is closed and owner SSH, sudo and file transfer still work.
- [x] Set 30-day backup expiry. Retest both restores and replay deletions so old data stays deleted.
- [x] Trigger Oracle and external alerts. Confirm inbox delivery for outages, low disk, stale backups, and moderation backlog.
- [x] Run lint, typecheck, and tests. Back up, deploy, smoke-test, and verify rollback. Verify the active release's account, sync, Community, ranked photo and deletion paths with synthetic data in isolation.

[Operations runbook](OPERATIONS.md)

## 2. Finish the app

- [x] Implement the intro, first-use walkthrough, and past-date behavior.
- [ ] Lock v1 scope. Test onboarding, tracking, and history on small screens and with accessibility settings.
- [ ] Fix chart jumps and zoom-dependent values. New points must preserve earlier history.
- [ ] Test offline restart, two-device sync conflicts, account switching, backup import/export, and upgrades.
- [ ] Play a real Community round and a three-account ranked match. Check Berlin midnight, photo deadlines, flags, and one Elo update.
- [ ] Test camera permissions, sharing, upload retries, and push notifications with the app closed on both platforms.
- [ ] Run a beta. Aim for 8/10 users to finish setup and a first action unaided, and 10/30 activated users to track again on day seven.

## 3. Privacy and security

- [x] Rotate the exposed SSH key and verify revocation.
- [x] Complete the scoped security review and add reporting, blocking, and moderation.
- [ ] Confirm launch countries and minimum age with qualified review. Users aged 14–20 may need different safeguards by country.
- [ ] Confirm publisher, tax, and trader details. Review data collection, sensitive habit data, retention, vendors, and transfers. Publish accurate policies.
- [ ] Test in-app and web account deletion, data export, photo removal, and waitlist consent and expiry.
- [ ] Rehearse moderation, appeals, and incident escalation. Assign a backup operator.
- [x] Recheck account and photo isolation, sessions, abuse limits, private logs, and dependencies. Fix release blockers.

[Security evidence and privacy checklist](SECURITY-PRIVACY.md)

## 4. Payments

- [ ] Choose free at launch or ads with a one-time remove-ads purchase. Align the intro, product scope, and listing.
- [ ] Estimate revenue after store fees, tax, refunds, hosting, and support. Set the price and budget.
- [ ] If charging, set up store agreements and payouts. Create a one-time product in both stores and use native store billing.
- [ ] If charging, verify purchases on the server. Test pending purchases, duplicates, refunds, restore after reinstall, and account switching.
- [ ] If showing ads, clear youth and consent rules. Test the ad shutoff and confirm paid users stay ad-free.

[Apple payment rules](https://developer.apple.com/app-store/review/guidelines/#payments) · [Google Play payment rules](https://support.google.com/googleplay/android-developer/answer/10281818)

## 5. Publish

- [x] Set up the EAS project, app ID, and Android signing.
- [ ] Verify store accounts, Apple signing, and current SDK requirements.
- [ ] Run TestFlight and Play testing. Play personal accounts created after 13 November 2023 need 12 testers opted in for 14 consecutive days before applying for production access. [Play requirements](https://support.google.com/googleplay/android-developer/answer/14151465)
- [ ] Prepare screenshots, ratings, privacy disclosures, and support/deletion links. Give reviewers access to a timed match.
- [ ] Test signed builds on physical devices. Submit both builds and any launch purchase for review.
- [ ] Release to the waitlist in batches. Pause invitations for critical defects or safety issues.

[Store release checklist](RELEASE.md)

## 6. Advertise

- [ ] Test two messages on the landing page and store listing. Compare accountability with the fictional stock chart.
- [ ] Try founder demos, small creators, and friend invites. Disclose paid or gifted promotions and get reuse permission.
- [ ] Measure first completions and day-seven and day-28 tracking. Ask users whether the app helps them build routines.
- [ ] Run one capped paid test after repeatable retention and privacy clearance. Set a stop rule. Scale only if expected net revenue per retained user exceeds acquisition cost.
