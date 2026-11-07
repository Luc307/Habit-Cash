# Security, privacy and operations

Last reviewed: 6 November 2026. This file distinguishes technical evidence from launch approval. Public acquisition remains blocked while the unresolved launch decisions below remain open. No external penetration-testing engagement or security plugin was run; Luc excluded that step.

## Ownership and release decisions

- Moderation, privacy support and incident operator: Luc Klein, kleinluc09@gmail.com (confirmed in chat).
- Intended launch markets: worldwide (Luc's stated preference). This requires a country-specific legal and youth review, not a claim that one policy covers every country.
- Minimum age: not decided. The existing product target is 14–20; that is not verified consent, age assurance or legal approval.
- Publisher identity shown in the app: Luc Klein. Business/trader status, any guardian/company arrangements, registration, tax, developer account ownership, public business address and owned domain remain for Luc to confirm. Do not invent these facts or publish a home address without an informed decision.
- Domain currently uses sslip.io. Replace with a domain Luc owns before acquisition; update CORS, native public API URL, public notices, notifications and store links together.
- No advertising or analytics SDK is initialized. Intro funding preferences are device-only informational choices; they are not consent to advertising, analytics, tracking or a purchase. Do not add those services until age/country/lawful-basis decisions are approved.

## Credentials and repository review

The former tracked Oracle key was introduced in commit dfe4518 (27 October 2026). Replacement Ed25519 key was generated outside Git at `%USERPROFILE%\.ssh\tracker-oracle-2026-11`, with inheritance removed and access limited to Luc's Windows account. Replacement SSH and noninteractive sudo were verified before authorized_keys was changed. A second replacement login succeeded; an IdentitiesOnly login with the old key returned Permission denied. The old key pair was removed from the working tree and added to ignore rules. Deployment accepts TRACKER_SSH_KEY or -IdentityFile.

GitHub API review found the repository private and Luc307 as the only listed collaborator. No repository Actions secrets or hooks were listed. Five recent workflow logs were inspected for private-key markers without printing log contents; none were found. This is a limited review, not proof that historical logs, forks, clones or other credentials were never exposed. Git history still contains the revoked key. Do not force-rewrite shared history without a coordinated decision; revocation is what removes access. Rotate again if replacement access is exposed. Never paste secrets in chats or tickets.

## Safety operation

Users accept versioned content rules before creating/joining communities or queueing/submitting ranked evidence. Old clients receive a clear update/rules message. Reports use fixed categories, do not copy photos or private plans, and are limited to players the reporter encountered. Evidence reports require membership of the related match. Requests are idempotent; each account may make 20 reports per rolling day. Reports are private to the operator and never become scoring flags. JPEG evidence is structurally validated, bounded to 1600 pixels per dimension, stripped of application/comment metadata on the server, and hashed after preparation. Profile uploads use the same preparation with 512-pixel dimensions and a 200,000-character limit. This is not full image decoding or visual content classification. Photo abuse limits are 200 uploads per rolling day and 100 MB of active encoded photos per account, separate from legacy three-slot rules. New accounts require 12–50 password characters; existing passwords remain usable.

Blocking hides each party's photos and public profile content from the other, prevents ranked rematching and joining a community containing a blocked player, and cancels their unfinished shared ranked match without Elo penalties. Community standings remain as numbers; blocks do not impose the Community leaving penalty. Already downloaded images/screenshots cannot be recalled. Unblocking does not remove a block set by the other person. Safety information, report selection, blocks and local backup/deletion controls live in Account > Safety and privacy. The screen lists only players encountered by that account and their accessible shared photos, never photo bytes or unrelated users. Contextual safety sections were removed from competition and Settings at Luc's request.

Only trusted SSH administrators can operate moderation. There is no public administrator endpoint or secret embedded in the app. Queue output contains identifiers and categories, not photo bytes or synced private plans:

```sh
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js queue
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID remove
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID suspend
sudo -u tracker env COMPETITIVE_DB=/var/lib/tracker/competitive.sqlite node /opt/tracker/current/app/server/moderate.js resolve REPORT_ID dismiss
```

Removal clears the active photo and caption, records a removal tombstone, and cancels affected unfinished matches. Scoring flag reversals cannot restore removed material. Suspension revokes sessions/push registrations, prevents sign-in, hides the profile and all evidence, removes queue entries and cancels unfinished ranked matches. Finished scores are not retroactively reranked. Reports are removed on related account/evidence deletion; resolved reports expire after 30 days. Backups retain their normal expiry limits. Never restore old backups into production without reapplying subsequent account deletions, blocks, removals and restrictions from the incident/deletion register.

For non-child-safety content only, `export-photo REPORT_ID /PRIVATE/PATH.jpg` writes one new mode-600 review copy, refusing to overwrite files. Never use a web directory. Do not include the copy in backups, tickets, chat or email; delete it after review. Child-safety exports are refused. Legal preservation duties need specialist guidance before irreversible deletion in an actual incident.

Response procedure:

1. Check alerts and the queue at least daily. Target immediate triage for child-safety reports and credible immediate threats, within one hour when available; other reports within 24 hours. These are operator procedures, not a guaranteed staffed SLA. A single operator needs a backup person before public acquisition.
2. Block access to dangerous content/accounts promptly. Do not investigate by contacting a suspected abuser, downloading suspected child-abuse material or forwarding it. Record minimal report IDs, UTC times, action and incident category in a restricted incident register, without reproducing illegal content.
3. For immediate danger use the relevant local emergency service. For suspected illegal content, consult the relevant competent authority and qualified legal/safeguarding support for the affected countries. Establish jurisdiction-specific reporting contacts and evidence-preservation duties before launch. No universal reporting deadline or legal conclusion is claimed here.
4. Handle good-faith reports without retaliation. For malicious reporting, inspect context, dismiss unsupported reports and restrict repeat abusers if justified. Report counts do not automatically remove content or change Elo.
5. Appeals go to kleinluc09@gmail.com with report/match identifiers, never harmful images or passwords. Check the decision and record a minimal outcome; do not promise restoration of erased photos.

## Recovery and retention

App and waitlist databases require separate private backups. The shared backup program supports `competitive` and `waitlist` prefixes, verifies SQLite integrity and foreign keys, produces standalone snapshots, keeps no more than seven local snapshots and removes snapshots older than seven days. In OCI, it checks private access and disabled versioning before upload, deletes dated objects older than 30 days, and updates the success marker only after the entire configured job succeeds. Configure independent 30-day bucket lifecycle deletion as a second control; OCI lifecycle execution is best effort, not an exact erasure-at-the-second guarantee. Do not enable bucket versions, retention locks or public access without revising privacy notices and deletion procedures.

App snapshots: `/var/lib/tracker/backups`, OCI prefix `tracker/`.
Waitlist snapshots: `/var/lib/tracker-waitlist/backups`, OCI prefix `waitlist/`.
The waitlist service uses a protected systemd dynamic-user directory. The backup job reuses that identity and directory, rather than granting the app account access to waitlist emails.

Waitlist records now expire after 90 days. New signup requires an unchecked explicit invitation-email checkbox; the server stores notice version 2026-11-06 and signup time. Existing entries have NULL consent and must be excluded from mailings until consent is reconfirmed. Signup is not email ownership verification; verify ownership before invitations. Removal requests must clear the signup and references to its invite code. Keep a minimal deletion register outside restorable snapshots for replay after recovery. Do not put raw addresses into chat or incident logs.

Isolated recovery:

1. Download one object for each database to a protected temporary directory on the server, never over the live database. Record object name and checksum, not contents.
2. Run `node /opt/tracker/current/deploy/restore-check.mjs DOWNLOADED_APP.sqlite` and `node /opt/tracker/current/deploy/restore-check.mjs DOWNLOADED_WAITLIST.sqlite --waitlist`. The checker copies into a private temporary database, checks integrity/foreign keys/schema and, for app data, opens current migrations. Temporary copies and sidecars are removed; production is untouched.
3. If production recovery is necessary, stop the affected service, preserve the current database and sidecars privately, choose compatible application code, restore the verified copy, apply deletion/moderation changes since the snapshot, set owner/mode correctly, restart and verify health plus account isolation. Retain the previous release for code rollback. Never restore an old database merely to undo a code release.
4. Run a recovery drill after backup/retention changes and before public launch. A local restore alone does not prove OCI recovery; record off-server upload, download and both restore outputs separately.

## Alerts and incidents

`/api/healthz` checks database access, backup freshness (26 hours) and disk space (at least 512 MiB and 10% free). `/launch/healthz` checks the separate waitlist and its backup. `/api/operations-healthz` reports only ok/degraded, returning 503 for safety reports older than 24 hours or child-safety reports older than one hour; it never exposes reports or counts. Updated repository availability workflow checks these endpoints every 15 minutes once that workflow is on the default branch. A local workflow file is not proof of remote execution or email delivery.

The optional tracker-operations timer runs every 15 minutes. With OCI_ALERT_TOPIC configured, it uses instance identity to send generic health, backup/disk and moderation alerts to a confirmed OCI email subscription. It sends a new status immediately, repeats unresolved alerts no more often than every six hours, and sends recovery. An explicit `check-operations.mjs --test` verifies publishing; Luc must confirm inbox receipt to establish delivery. Local monitoring cannot detect a completely dead VM, so retain an independent external check and confirm its failure notifications as well. Never claim alerts work solely because an HTTP endpoint is healthy.

For an incident, restrict access, preserve minimal evidence, rotate affected credentials, determine the affected data and time window, restore safely and document corrective action. Assess notification duties with qualified legal advice. GDPR may require supervisory-authority notice within 72 hours after becoming aware of a qualifying breach, and affected-user notice for high-risk breaches; not every outage is a reportable breach. Record the assessment and reasons.

## Dependency review

The fresh npm audit initially reported 20 findings (5 high, 14 moderate, 1 low). A reproduced malformed-query freeze in query-string/decode-uri-component was fixed by vendoring upstream decode-uri-component 0.5.1 with only its export adapted to CommonJS. SDK 57 Router still requires that interface. License/provenance and timed regression test are included. A fresh install must use the checked-in lockfile and vendor directory.

Current audit: 17 findings (2 high, 14 moderate, 1 low); the high entries are Zod and its Expo CLI parent. Expo CLI/tooling is not shipped in the dependency-free Node API deployment or executed to serve the static web export. No vulnerable Zod validation path was identified in the deployed API. A blind Zod 3-to-4 override, glob/minimatch major override or SDK downgrade is not safe. Keep the findings open for a compatible SDK/tooling update or explicit release decision. Builds must use trusted project inputs; do not expose Expo development tooling to the internet. This is reachability analysis, not dismissal of the audit.

## Legal and young-user launch gate

Before worldwide acquisition, Luc and qualified advisers must document:

- Applicable publisher/business/trader/registration/tax and developer-account ownership requirements, including any guardian/company arrangements; public contact and support details; owned domain.
- Country-by-country minimum age, lawful basis for each purpose, parental consent/verification where required, age assurance and child-friendly notices. An app-store rating or self-declared age is insufficient evidence of lawful processing.
- Treatment of sensitive health/addiction or other inferred habit information. Local-only tracking is available; do not assume that ordinary service consent covers GDPR special-category data or that a fictional score is mental-health advice.
- DPIA screening and, if required, a completed DPIA before high-risk processing; minors, behavioural monitoring, sensitive plans and shared photos require explicit assessment.
- A processing register covering Oracle Frankfurt hosting/backups, Expo Push Service/APNs/FCM, Gmail support and network/DNS providers; processor agreements, subprocessors, international-transfer mechanism and any required transfer assessment. EU hosting alone does not settle transfers.
- Privacy policy/terms/content rules/legal notice, data retention, export/deletion ownership verification and response times, waitlist consent/ownership confirmation, breach response, escalation contacts and a substitute moderation operator. Exported private backups do not include other players' photos or the private moderation queue; access requests may need a separate verified operator response.

Primary references reviewed: [Apple UGC](https://developer.apple.com/app-store/review/guidelines/#user-generated-content), [Google UGC](https://support.google.com/googleplay/android-developer/answer/9876937), [EU child safeguards](https://commission.europa.eu/law/law-topic/data-protection/information-business-and-organisations/legal-grounds-processing-data/are-there-any-specific-safeguards-data-about-children_en), [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng), [OCI bucket IAM](https://docs.oracle.com/en-us/iaas/Content/Identity/Reference/objectstoragepolicyreference.htm), [OCI lifecycle](https://docs.oracle.com/en-us/iaas/Content/Object/Tasks/usinglifecyclepolicies.htm), [OCI Notifications IAM](https://docs.oracle.com/en-us/iaas/Content/Identity/Reference/notificationpolicyreference.htm), [Expo SDK 57](https://docs.expo.dev/versions/v57.0.0/).

## Verified deployment evidence — 6 November 2026

Initial security release tracker-20261106-174452-0e671f7 passed clean dependency installation, lint, typecheck, 224 tests, server build, web export, deployment backup/restore and API smoke checks. Both intro preview routes were preserved after coordination with the Intro/introduction chats. The subsequent JPEG hardening follow-up is recorded separately after its deployment.

The OCI bucket was verified private with versioning disabled, and both instance-principal upload jobs succeeded. App object tracker/competitive-2026-11-06T17-46-47-200Z.sqlite and waitlist object waitlist/waitlist-2026-11-06T17-46-53-145Z.sqlite were downloaded and restored in transient systemd services with PrivateNetwork=yes, PrivateTmp=yes, ProtectSystem=strict and production database/config directories inaccessible. Both restore checks passed; temporary downloads were removed. Disposable 2020-dated objects in both prefixes were removed by the actual backup jobs, verifying expiry permissions and behavior. The running waitlist process was verified to contain its backup-health setting. Bucket lifecycle configuration and alert inbox delivery still require separate confirmation.


Final account-screen follow-up: tracker-20261106-223058-0e671f7 passed isolated lint/typecheck, 228 tests with zero failures and one Windows skip (229 total). The four recovery tests, including the exact installer rollback function against temporary release/config paths, all passed on the Oracle Linux host with no skips. The deployed screen was verified by opening Account and its single Safety and privacy button, then inspecting the plain layout and controls. A low-contrast rules link was corrected and verified live. No rules were accepted and no reports, blocks, deletions or account credentials were changed through the user's browser.

Another user-authorized stock-change release, tracker-20261106-223409-0e671f7, then became current. A stale web overlay was rejected by its baseline guard rather than overwriting that release. Inspection showed the new release retained the security server/deploy files (only stock model/validation outputs differed), and already included the corrected rules link. Live API, moderation health and waitlist health all returned ok; both backup jobs remained successful. The one-time pre-migration waitlist snapshot was removed after independent OCI restore verification, leaving managed backups as the recovery copies.

The expanded GitHub workflow update was rejected with HTTP 404 under the current credential. The existing external website/API workflow was dispatched successfully (run 42265579287); this does not prove email delivery or deployment of the expanded checks. Required owner actions remain: bucket lifecycle rule, confirmed OCI alert email/topic OCID, workflow write access, minimum-age/market legal review, publisher/business/domain decisions, and updated native builds/device checks before native public release. No whole-repository commit, force-push or merge of unrelated user work was performed.
