# Release checklist

## App

- [x] Configure the existing EAS project, native app ID `com.lucklein.tracker2027`, icons, splash and production API.
- [x] Configure Android signing in EAS.
- [ ] Configure Apple distribution credentials and build a signed iOS release.
- [ ] Install release candidates on real iOS and Android devices. Check offline save and reopen, two-device sync, backup import/export, camera, sharing, large text and screen readers. Configure APNs/FCM and test match notifications with the app closed.
- [ ] Resolve the remaining high-severity dependency findings or record a release decision. SDK 57 updates fixed the reported node-forge findings. The audit still flags Expo Router's URL decoder and Expo tooling's Zod dependency. Do not force a downgrade or major upgrade through npm audit.

## Privacy and stores

- [x] Add public privacy, terms, support and account-deletion routes. The web account screen supports deletion without reinstalling the app.
- [ ] Review the legal pages and confirm any public business address or trader disclosures before submission.
- [ ] Add player blocking and a moderation process for shared photos and other player content. Competitive scoring flags do not replace abuse moderation. See [Apple's user-generated content guidelines](https://developer.apple.com/app-store/review/guidelines/#user-generated-content).
- [ ] Complete developer account verification, store screenshots, age ratings and data disclosures. Submit signed builds for review.

### Listing draft

**Store title (iOS and Android)** Habit Cash

**App Store subtitle** Build. Grow. Compete.

**Store creative** Use the [listing assets](store/README.md) in order.

**Google Play short description** Build. Grow. Compete. Track habits and grow your in-game stock.

**Description** Build a routine with habits, tasks and goals for things you want to quit. Review your streaks and progress over time. Track on your device without an account, or sign in to sync your progress and join optional Community rounds and ranked challenges. Stock values and rewards are fictional.

**Publisher** Luc Klein

- [Privacy policy](https://tracker.130-61-72-172.sslip.io/privacy)
- [Terms](https://tracker.130-61-72-172.sslip.io/terms)
- [Support](https://tracker.130-61-72-172.sslip.io/support)
- [Delete account](https://tracker.130-61-72-172.sslip.io/delete-account)

For store disclosures, review account names and credentials, synced habit and task content, progress and interactions, optional profile and evidence photos, and notification tokens. Review who can see submitted photos, objective names and captions. The app supports account deletion and uses HTTPS. The current release has no advertising SDK. Verify the forms against the signed binaries and enabled services.

## Server

- [x] Health endpoint, scheduled external availability checks, local database backups, deployment restore check and rollback.
- [x] Confirm GitHub Actions and Oracle failure notifications reach the operator.
- [x] Verify private OCI backups, 30-day expiry, both restores and deletion replay.
- [x] Close public SSH and verify deployment access through [OCI Bastion](OPERATIONS.md#ssh-through-oracle-bastion).

Signed release candidates use the existing HTTPS API in `eas.json`. An owned domain and waitlist promotion are deferred. Keep the privacy, support and deletion pages public during store testing and review.
