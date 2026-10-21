# Accounts and device sync

The top-right account icon opens account access, sync status and account deletion. Signed-out users see Account name and Password directly below the title divider. The left-aligned Continue action calls `/authenticate`: a new name creates an account; an existing name requires its correct password. Both paths sign in immediately and use the existing device synchronization. Below a subtle divider, three paragraphs explain account creation/sign-in and credential requirements, synchronization across devices, and optional account use. No email, verification code or email provider is required.

## Account names and passwords

Account names use 3–24 letters (a–z), numbers or underscores. Surrounding spaces are removed and names are stored in lowercase. `Luc` and `luc` identify the same account. The database enforces uniqueness, including simultaneous registrations. Taken names produce an actionable error.

Passwords use 5–50 characters and are salted and hashed with scrypt. Passwords are never saved by the app. Sessions use HttpOnly/SameSite cookies on web and SecureStore on native, with a 30-day expiry. HTTPS is required in release builds. There is no password recovery: users must keep their account name and password safe. An existing name with a wrong password returns “Name already taken. Password incorrect.” Signed-out account errors appear in red beside Continue, wrapping within the available space.

## Existing accounts

The API adds a username column and a unique index without deleting account IDs, password hashes, sessions, community history or synchronized progress. Existing display names become lowercase account names; unsupported characters become underscores. Collisions receive `_1`, `_2`, and so on. The migration is transactional and idempotent. An existing signed-in user can see the assigned name on the account screen. The server owner can look up assigned names in the `accounts.username` column for users who are already signed out.

The old email column and any old verification tables remain unused for migration safety. New registrations store only an internal placeholder in that legacy column; no email is requested or sent. Resend settings can be removed from the server environment. Verification and email-reset endpoints no longer exist.

Deploy the app and API together: older email-only app builds cannot use the new sign-in endpoint. Back up the SQLite database and previous program files before deployment. For rollback, stop the API and restore the matching pre-migration database backup and previous app/API files; do not run the old email-only server against the expanded database. No deployment or production database migration is performed by the source-code change itself.

## Device sync

Account data includes habits, tasks, categories, schedules, runs, completions, stock effects and feedback preferences. Private titles are uploaded to the account server but never shown to other Competitive players. Session tokens and Competitive outboxes are excluded from the shared copy. Screen filters stay local.

Local storage remains SQLite on native and IndexedDB on web. Local edits mark a durable account revision as dirty. The foreground app syncs after edits, when connectivity returns, on foreground return and every 15 seconds. Closed/backgrounded apps resume syncing when reopened. Sign in with the same account name and password on another device to restore progress.

The server stores a revisioned snapshot per account. A clean device downloads the latest copy. Uploads require the expected server revision; stale writes cannot overwrite a newer copy. Simultaneous edits produce a visible conflict. The account screen offers a backup export and an explicit choice between this device and the account copy. This version replaces a complete snapshot and does not merge conflicting edits. A new account adopts device data; signing into an existing account with local habits asks which copy to keep.

Signing out requires a completed sync, then clears account data from this device. Signing in restores it. Account deletion also deletes the shared snapshot and all sessions; other devices are rejected when they reconnect. Their offline storage is not remotely erased, and exported backups remain under the user's control.

## Validation

Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run server:build` and `npx expo export --platform web`. Tests cover username normalization and uniqueness, concurrent registration, password validation/hashing, legacy migration and restart, sessions, account isolation, shared habits/completions, invalid snapshots, offline edits and stale writes. Deployed HTTPS, SecureStore persistence and two physical devices still require release checks.

Deployed on 20 October 2026 to https://tracker.130-61-72-172.sslip.io. Public HTTPS checks passed for username registration/login, secure cookies, shared progress across sessions, conflict protection and account isolation. Temporary deployment accounts were removed. The account form was checked in the browser; physical-device validation remains outstanding.

## Profile picture and account layout

The account name and a 64-point profile picture share the top row. Tapping the picture opens Upload photo, Change photo and Remove photo as applicable. Only a photo explicitly selected by the user is read; camera and microphone permissions are disabled. The selected image is center-cropped to a square and encoded as a 256×256 JPEG before saving. Profile data is bounded to 200,000 characters and validated on import and the API. As requested in the lobby refinement, community members now see each other's account pictures. The community response selects only the picture and public name, never the private habit or progress snapshot. Code previews do not expose pictures; community/result endpoints retain membership checks. Changing or removing a picture updates subsequent community responses.

The ownership text and latest synchronization time share the next row. Synchronization remains automatic after edits, when reconnecting, on foreground return and on the 15-second foreground retry; the account page has no manual sync button. Conflict choices remain available when needed. Sign out and Delete account are the final actions, aligned side by side at the bottom with bordered red treatments, stronger for deletion. Both still require confirmation.

The profile update was deployed on 20 October 2026. All 70 tests, lint, type checks, server compilation and the production web export passed. Upload/change/removal were exercised in the local browser, including automatic save and reload. Phone (390 px) and desktop layouts were inspected. Public HTTPS checks verified that profile upload/change/removal persist across account sessions without losing habits and progress; temporary test accounts were deleted. Native development/release clients need rebuilding to include the new Expo ImagePicker and ImageManipulator modules; physical devices were not tested.

## Editable names and quiet synchronization

The top-right account button displays the selected profile picture. The pencil beside the account name opens an inline editor. The authenticated `/account-name` endpoint enforces the same case-insensitive uniqueness and validation as registration. Renaming preserves the account ID, sessions, picture, shared progress and community membership; the new name is required for the next sign-in.

Background polls do not put controls into a loading state. Interactive actions wait for any pending poll. Unchanged remote revisions preserve local plans, screen selections and the current tracking timestamp. The last-sync time remains visible while changes are pending; conflicts remain explicit.

Deployed on 20 October 2026 with 72 passing tests, lint, typecheck, server compilation and production web export. Public checks verified name conflicts, renamed sign-in, preserved sessions/progress, profile synchronization and isolation. Temporary deployment accounts were removed. The browser verified the photo button, inline name errors and the simplified Competitive page; physical devices remain untested.

The subsequent community refinement doubles only the navigation photo to 64 points. Shared subpages now use a consistent 40-point title, top-right Back and divider. Community creation no longer asks users to connect a run: create/join requests carry the current account run offer, which the server validates and initializes within the same transaction when no competitive run exists. Retries reuse the persisted request identity; existing competitive progress is preserved. Invalid requests roll back initialization. All 74 tests, lint, typecheck and builds pass.

On 21 October 2026, shared subpage titles increased to 48 points. Join community now initially contains only the code field and Preview community. Successful previews retain community details and the join action; changing the code clears the preview. Mobile/desktop layouts and the full preview/join flow were checked locally. The Oracle web release was verified publicly for the new Join community title, shared title size and accessible route. Lint and typecheck pass.
