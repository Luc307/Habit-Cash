# Security, privacy and operations implementation plan

Goal: Complete authorized technical work for ROADMAP section 2; record real evidence and unresolved owner decisions.

Architecture: Keep SQLite, existing authenticated API, Expo Router and current UI patterns. Add safety tables and an SSH-only operator command. Safety reports never act as competition votes. No new third-party service, ads, analytics or penetration-testing plugin.

Constraints: Preserve uncommitted intro tests/plan. Production currently runs 53dd31e while checkout is 0e671f7: deploy a staged security-only release from the actual production revision. Never copy unrelated current UI changes into production. SDK 57 docs checked before mobile API changes. Secrets stay outside Git and chat.

- [x] Verify production access, release, repository access/history, dependency audit and existing controls.
- [x] Generate protected replacement SSH key outside repository; test replacement with sudo, revoke old key, verify old refusal.
- [x] Remove tracked key pair; change deploy default and operations instructions.
- [x] Add failing tests for account isolation, malformed/oversized requests, authentication/revocation, reporting, blocking, moderation removal, retry/abuse limits and deletion.
- [x] Implement safety reporting, reciprocal content blocking and matchmaking exclusion, content rules acceptance, moderation queue/remove/suspend through local operator CLI. Preserve scoring disputes separately.
- [x] Restrict production developer tools; bound throttling state and sensitive error logs. Resolve compatible dependency findings and re-audit.
- [x] Add waitlist backup/retention and restore validation, disk health and checks. Verify OCI permissions; configure private bucket and perform downloaded isolated restore if access permits.
- [x] Publish precise privacy/content guidance and incident/moderation runbooks; record required publisher, market/age, operator, legal and alert-delivery decisions without inventing approval.
- [ ] Run lint, typecheck, tests, server compilation and web export. Deploy only security changes against production revision with backup/restore/smoke/rollback checks; verify public app and waitlist.

Review focus: no outsider photo/report access; blocked parties cannot obtain one another's content or rematch; retries create one report; removal survives score-flag reversal; no stale native client bypass of policy acceptance; deletion removes related safety personal data; failed backup never writes successful marker; waitlist stays routed after API deployment.

Luc's 6 November refinement: consolidate safety/privacy information, reporting, blocks, rules acceptance and data controls into Account > Safety and privacy. Use a plain background and text layout. Preserve public policy routes for store links. No in-feed or Settings safety sections remain.

Verified 6 November: applicable web/API changes deployed; app/waitlist OCI restore and expiry passed. Account screen live. Remaining section 2 owner/access gates are documented in SECURITY-PRIVACY.md and remain open rather than claiming launch approval.
