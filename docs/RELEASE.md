# Release blockers

**Status:** The web app and API are deployed. The native apps are not ready for public store release. This list separates work that can be done in the repository from work that needs device, store, or cloud access.

## Required before a public launch

- [ ] **Store builds:** confirm the final iOS bundle ID and Android package ID; add final icons and launch artwork; configure signing; build and install release candidates for both platforms.
- [ ] **Store accounts:** complete App Store Connect and Google Play listings, screenshots, privacy disclosures, age ratings, pricing, and review submissions.
- [ ] **Ads and purchase:** select providers, configure real ad placement and the one-time remove-ads product, then verify purchase, cancel, pending, restore, refund, consent, age, and no-fill behavior in both store sandboxes.
- [ ] **Privacy and support:** publish a privacy policy, terms, and a support contact. Explain account sync, deletion, backup retention, local-only data, and the lack of password recovery.
- [ ] **Native acceptance:** test offline save/reopen, sync, sharing, photos, import/export, navigation, accessibility, large text, and screen-reader behavior on real iOS and Android devices.
- [ ] **Performance and usability:** measure startup, save feedback, and scrolling on named release devices; run moderated rule-understanding tests with the intended audience.
- [ ] **Stable domain:** replace the `sslip.io` address with a domain controlled by the product owner and verify DNS and HTTPS.
- [ ] **Off-site backup:** create a private OCI Object Storage bucket with versioning disabled, grant the Oracle VM instance-principal access to that bucket, configure the three `OCI_BACKUP_*` values in `/etc/tracker/api.env`, and run a backup plus restore check. Local backups alone do not protect against loss of the VM.
- [ ] **Dependency advisories:** the October 22 lockfile audit reports 19 findings (16 high, 3 moderate). npm's suggested fixes require an incompatible Expo/React Native major change or a downgrade. Do not force them; resolve on a supported SDK or document an explicit risk acceptance before store submission.

## Repository work completed

- [x] API health endpoint and scheduled public availability check.
- [x] Per-client API rate limits behind the trusted local Caddy proxy.
- [x] Pre-deploy database backup, immutable releases, health-gated switch, and automatic rollback on API failure.
- [x] GitHub Actions checks for lint, typecheck, tests, server compilation, and web export.
- [x] Backup integrity and restore-check commands; optional OCI Object Storage upload and 30-day rotation.
- [x] Account screens disclose server sync, backup retention, and offline copies on other devices.
- [x] Product data decisions recorded: account conflicts replace whole snapshots; planning time zone stays fixed for a run; offline web cold start is out of scope.
- [x] Current product, release, and operations documentation consolidated in English.

## External setup still required

These steps need access or choices outside the repository: domain purchase and DNS, OCI bucket and IAM policy, GitHub failure-notification preferences, physical test devices, Apple and Google developer accounts, ad and payment providers, and final legal/privacy review.
