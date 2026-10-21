# Unser Oracle-Server

## Daily automatic loss — 21 October 2026

Web and API deployed together under `/opt/tracker/releases/auto-loss-20261021/`. [Daily automatic loss](../auto-loss.md) documents the midnight budget, +15% target, late edits, deterministic fluctuations and upgrade behavior. The editor, rules, history and run summary now describe the same calculation.

All 109 tests, lint, typecheck, server compilation and production web export passed. The verified backup is retained with previous app/web files in the release directory; the downloaded copy is `.server-build/oracle-backups/before-auto-loss-2026-10-21.sqlite`. Preflight preserved stock and historical gains for all three stored accounts. Public HTTPS checks passed for v4 account persistence, task/habit rewards, late budget changes, matching personal/community stock, private-plan isolation, routes and the exact exported bundle. Temporary verification accounts were deleted. API and Caddy are active. Native packages were not rebuilt or published.

## Daily progress habit calendar — 21 October 2026

Habits always show four rows of seven cells, starting at creation for new habits and rolling through the latest 28 days once mature. Future cells remain empty. Only Quit objectives stop at their fixed finish date. Web deployed under `/opt/tracker/releases/daily-progress-20261021/`, retaining `previous-web`; the database backup service completed before replacement. All 96 tests, lint, typecheck and production web export pass. Public HTTPS verification confirms Tracking serves the exact exported bundle. Native packages were not rebuilt.

## Was auf welchem Computer läuft

Dein iPhone oder Browser zeigt die App. Der Oracle-Server verwaltet Konten, Communities und synchronisierte Competitive-Ereignisse. Deine persönlichen Habits und Tasks bleiben zusätzlich lokal gespeichert.

- **Web-App:** https://tracker.130-61-72-172.sslip.io
- **App-Server:** https://tracker.130-61-72-172.sslip.io/api
- **SSH-Adresse:** `ubuntu@130.61.72.172`
- **Betriebssystem:** Ubuntu 24.04, ARM64.
- **Laufzeit:** Node.js 24, installiert über NodeSource.

sslip.io übersetzt die IP im Namen in deine Serveradresse. Dafür brauchst du keine Domain zu kaufen. Der Dienst gehört einem externen Anbieter. Wenn sich die öffentliche IP ändert, muss auch diese Adresse angepasst werden. Eine eigene Domain kann später dieselbe Aufgabe übernehmen.

Caddy nimmt HTTPS-Anfragen entgegen, verwaltet das Zertifikat und leitet `/api/…` an den App-Server weiter. Alle anderen Anfragen bedienen die exportierte Web-App. Dadurch kommen Web-App und API von derselben Adresse; die Anmeldung mit sicheren Cookies funktioniert ohne fremde Cookie-Domain.

## Dauerbetrieb

`systemd` ist die Dienstverwaltung von Ubuntu. Sie startet `tracker-api` nach dem Booten und startet den Prozess nach einem Absturz erneut. Eine offene SSH-Verbindung ist nicht erforderlich. Dein PC darf ausgeschaltet sein.

Das setzt voraus, dass Oracle die virtuelle Maschine weiter bereitstellt. Ein Dienst auf der Maschine verhindert keine Abschaltung, Rückforderung oder Störung des Cloud-Anbieters.

Dateien auf dem Server:

| Pfad | Inhalt |
| --- | --- |
| `/opt/tracker/app` | Kompilierter App-Server, gehört root |
| `/opt/tracker/web` | Exportierte Web-App |
| `/etc/tracker/api.env` | Einstellungen des App-Servers |
| `/etc/caddy/Caddyfile` | HTTPS und Weiterleitung |
| `/var/lib/tracker/competitive.sqlite` | Konten und Competitive-Daten |
| `/var/lib/tracker/backups` | Die letzten sieben erfolgreichen Backups |

Der App-Server läuft als eigener Benutzer `tracker`. Er darf seine Daten schreiben, aber den Programmcode nicht ändern. Port 3001 ist nur innerhalb des Servers erreichbar. Die öffentlichen Web-Ports sind TCP 80 und 443. Die Oracle-Sicherheitsliste und die Ubuntu-Firewall müssen beide diese Ports erlauben; SSH bleibt auf Port 22.

## Die wichtigsten Befehle

Diese Befehle gehören in das Ubuntu-Terminal nach der SSH-Anmeldung:

```bash
# Status anzeigen. Mit q zurück zum Terminal.
sudo systemctl status tracker-api caddy

# Letzte Meldungen des App-Servers lesen.
sudo journalctl -u tracker-api -n 50 --no-pager

# App-Server neu starten, zum Beispiel nach einer Einstellungsänderung.
sudo systemctl restart tracker-api

# Nächsten automatischen Backup-Termin anzeigen.
systemctl list-timers tracker-backup.timer

# Sofort ein Backup erstellen und prüfen.
sudo systemctl start tracker-backup
sudo journalctl -u tracker-backup -n 10 --no-pager
```

Ein Aufruf von `/api/me` ohne Anmeldung liefert HTTP 401. Das ist die erwartete Antwort und zeigt, dass der App-Server erreichbar ist.

## Backups

Jeden Tag gegen **03:00 UTC** läuft ein Backup, mit bis zu fünf Minuten zufälliger Verzögerung. Verpasste Termine werden nach dem nächsten Start nachgeholt. Das Skript verwendet die SQLite-Backup-Funktion, während die App weiterlaufen kann. Es prüft die Kopie und behält sieben Backups.

Diese Kopien liegen auf derselben Maschine. Bei Verlust der ganzen Maschine können auch diese Kopien verloren gehen. Deshalb zusätzlich regelmäßig eine geprüfte Kopie auf deinen eigenen PC herunterladen. Die Datenbank enthält personenbezogene Daten und Passwort-Hashes; nicht veröffentlichen oder zu Git hinzufügen.

Eine erste Sicherung vom 20. Oktober 2026 wurde nach `.server-build/oracle-backups/competitive-2026-10-20.sqlite` auf deinen PC kopiert und geprüft. Dieser Ordner wird von Git ignoriert. Diese erste Kopie enthält noch keine echten Benutzerkonten; spätere Konten sind nur in neueren Backups enthalten. Weitere Kopien auf den PC erfolgen nicht automatisch.

Für eine Wiederherstellung zuerst den App-Server stoppen. Die aktuelle Datenbank einschließlich möglicher `-wal`- und `-shm`-Dateien in einem privaten Sicherheitsordner aufbewahren. Erst dann die geprüfte Backup-Datei als neue `competitive.sqlite` einsetzen, Eigentümer `tracker:tracker` und Rechte `600` einstellen und den Dienst wieder starten. Niemals nur eine Datenbankdatei während laufender Schreibzugriffe ersetzen.

## App auf dem iPhone

Die lokale `.env.local` enthält bereits:

```dotenv
EXPO_PUBLIC_COMPETITIVE_API_URL=https://tracker.130-61-72-172.sslip.io/api
```

Expo nach einer Änderung der Adresse neu starten und die App vollständig neu laden. Ein bereits gebautes App-Paket übernimmt lokale Änderungen nicht nachträglich; dafür muss eine neue passende Version gebaut werden.

Die Web-App nutzt denselben Server. Mit demselben Kontonamen und Passwort werden Habits und Fortschritt auf weiteren Geräten wiederhergestellt. Offline-Änderungen bleiben lokal gespeichert und werden bei erneuter Verbindung synchronisiert; siehe [Accounts](../accounts.md).

## Aktualisierung des Programmstands

Die Einrichtung ist als `server/deploy/install-ubuntu.sh` im Projekt gespeichert. Das Skript erwartet einen ausgepackten Release-Ordner mit `server/`, `src/`, `web/` und `deploy/`. Es wird auf Ubuntu mit `sudo bash deploy/install-ubuntu.sh HOSTNAME` ausgeführt. Es erhält die vorhandene Datenbank und die vorhandene `api.env`.

Für einen neuen Stand zuerst lokal Lint, Typecheck und Tests ausführen. Anschließend den Server mit `npm run server:build` kompilieren und die Web-App mit der richtigen öffentlichen API-Adresse exportieren. Nur diese erzeugten Dateien und `server/deploy` übertragen, keine privaten SSH-Schlüssel und keine lokale Datenbank. Vor dem Austausch einen geprüften Datenbank-Backup und eine Kopie des alten Programmstands behalten.

`server/deploy/smoke.mjs` prüft anonymen Zugriffsschutz, CORS und ungültige Registrierungen. Dabei werden keine Konten erstellt und keine E-Mails gesendet. Registrierung und Anmeldung mit einem eindeutigen Kontonamen und Passwort prüfen; siehe [Accounts](../accounts.md). Standardziel ist `http://127.0.0.1:3001`; `TRACKER_TEST_URL` kann die öffentliche HTTPS-Adresse einschließlich `/api` auswählen.

Der App-Server begrenzt Anfragen derzeit anhand der direkten Verbindung. Hinter Caddy teilen sich Nutzer diese Begrenzung. Für einen größeren öffentlichen Nutzerkreis muss die Begrenzung pro ursprünglichem Client am vertrauenswürdigen Proxy eingerichtet werden. Konten verwenden ausschließlich einen eindeutigen Kontonamen und ein Passwort. Eine E-Mail-Adresse oder E-Mail-Bestätigung ist nicht erforderlich.

## Geprüfter Stand am 20. Oktober 2026

- Web-App und `/competitive` sind öffentlich per HTTPS erreichbar.
- Registrierung, sichere Cookies, Cookie- und Bearer-Sitzungen, CORS, Abmeldung und erneute Anmeldung wurden auf dem echten Server geprüft. Temporäre Testkonten wurden gelöscht.
- Ein vollständiger Neustart der Maschine hat App-Server, Caddy und Firewall-Regeln automatisch wiederhergestellt.
- Die tägliche Backup-Aufgabe ist aktiviert. Ein heruntergeladenes Backup hat dieselbe Prüfsumme wie das Original und besteht die SQLite-Integritätsprüfung.
- Lint, Typecheck, 68 automatisierte Tests und der Web-Export sind erfolgreich. Die anonyme Startansicht wurde im Browser geprüft; sie meldet keine abgelaufene Sitzung mehr.
- Der Test mit zwei physischen Geräten, Flugmodus und anschließendem Upload steht noch aus. Dafür braucht Luc Zugriff auf seine Geräte.

Referenzen: [Caddy-Installation](https://caddyserver.com/docs/install), [Oracle-Sicherheitslisten](https://docs.oracle.com/en-us/iaas/Content/Network/Concepts/securitylists.htm), [sslip.io](https://sslip.io/), [Node SQLite-Backup](https://nodejs.org/download/release/latest-v24.x/docs/api/sqlite.html#sqlitebackupsourceDb-path-options).

## Kontonamen-Version vom 20. Oktober 2026

Die Web-App und der App-Server wurden mit der Anmeldung über eindeutigen Kontonamen und Passwort aktualisiert. Die Vorprüfung der Migration lief auf einer Datenbankkopie. Der bisherige Programmstand und eine geprüfte Datenbanksicherung liegen unter `/opt/tracker/releases/account-20261020-username/` (`previous-app`, `previous-web`, `database-before.sqlite`). Die Rücksicherung auf dem PC liegt unter `.server-build/oracle-backups/before-username-2026-10-20.sqlite` und wurde ebenfalls geprüft.

Über die öffentliche HTTPS-Adresse wurden die neue Web-Datei, die Account-Seite, sofortige Registrierung, Anmeldung mit Groß-/Kleinschreibung, sichere Cookies, Abmeldung, zwei Sitzungen desselben Kontos mit gemeinsamem Fortschritt, Schutz vor veralteten Schreibzugriffen und Kontentrennung geprüft. Temporäre Testkonten wurden anschließend gelöscht. Im Browser wurden das Accounticon und das Registrierungsformular mit ausschließlich Kontoname und Passwort geprüft. Zwei physische Geräte wurden nicht getestet.

Bei einem Update im Browser die Seite vollständig neu laden. Bereits gebaute native App-Pakete benötigen weiterhin eine neue Version; das Server-Deployment ersetzt kein iOS-/Android-Paket.
## Profilbild-Update vom 20. Oktober 2026

Das Profilbild und die vereinfachte Account-Seite sind veröffentlicht. Vorheriger Stand und geprüfte Datenbanksicherung liegen unter `/opt/tracker/releases/account-20261020-profile/`. Über HTTPS wurden Hochladen, Wechseln und Entfernen eines Profilbilds zwischen zwei Sitzungen sowie unveränderte Fortschrittsdaten geprüft. Die temporären Testkonten wurden entfernt. 70 Tests, Lint, Typprüfung und Builds sind erfolgreich.

## Account- und Sync-Update vom 20. Oktober 2026

Profilbild im Accountbutton, eindeutige Namensänderung, vereinfachte Competitive-Startseite und unauffällige Hintergrundsynchronisierung sind veröffentlicht. Vorheriger Programmstand und geprüfte Datenbanksicherung liegen unter `/opt/tracker/releases/account-20261020-quiet/`. Die lokale Sicherung `.server-build/oracle-backups/before-quiet-2026-10-20.sqlite` besteht die Integritätsprüfung.

72 Tests, Lint, Typprüfung und Produktionsbuild sind erfolgreich. Öffentliche HTTPS-Prüfungen bestätigen Namenskonflikte, Anmeldung mit neuem Namen, weiterhin gültige Sitzungen, erhaltenen Fortschritt, Profilbild-Sync und Kontentrennung. Temporäre Testkonten wurden entfernt. Native Pakete werden durch dieses Web-/API-Deployment nicht aktualisiert.

## Vereinfachte Community-Erstellung vom 20. Oktober 2026

Die größere Account-Schaltfläche, einheitliche Unterseitenüberschriften und die reduzierte Community-Erstellung sind veröffentlicht. Die Erstellung enthält Name, Dauer und Erstellen; der bisherige Verbindungsschritt entfällt. Erstellen und Beitreten initialisieren den Competitive-Lauf bei Bedarf automatisch innerhalb derselben Transaktion. Bestehende Daten bleiben erhalten.

74 Tests, Lint, Typprüfung und Builds sind erfolgreich. Über öffentliches HTTPS wurden automatische Initialisierung, Beitreten, wiederholbare Erstellung sowie Account- und Profilbild-Sync geprüft. Temporäre Testkonten wurden entfernt. Vorheriger Stand und geprüfte Datenbanksicherung liegen unter `/opt/tracker/releases/community-20261020-simple/`; die lokale Sicherung liegt unter `.server-build/oracle-backups/before-community-2026-10-20.sqlite`.

## Quit-Update vom 20. Oktober 2026

Quit ist als dritter Typ in der Web-App veröffentlicht, einschließlich Tagesplanung, Filtern, Erfolgen, Belohnungen und Streaks. Die API akzeptiert Quit in Backups, Kontosynchronisierung und Competitive-Ereignissen. Lint, Typprüfung, 74 Tests, Server-Build und Web-Export sind erfolgreich. Öffentliche HTTPS-Prüfungen bestätigen den aktuellen Quit-Build, Editor, Habits und Tracking sowie Zugriffsschutz und CORS.

Vorheriger Programmstand und geprüfte Datenbanksicherung liegen unter `/opt/tracker/releases/quit-20261020/`. Die heruntergeladene Sicherung `.server-build/oracle-backups/before-quit-2026-10-20.sqlite` besteht die Integritätsprüfung. Bestehende Konten wurden bei der Vorprüfung erhalten. Native iOS-/Android-Pakete wurden nicht veröffentlicht.

## Competitive dashboard — 21 October 2026

The name-size and creator-gap refinement is published under `/opt/tracker/releases/roster-20261021-names/`, retaining `previous-web`. Only player names increase to 18 points; the creator tag remains 13-point regular text and “(you)” remains 16-point bold. The tag has a 12-point horizontal gap and can wrap when necessary. Lint, typecheck and export pass. Browser measurements and public bundle checks confirmed the intended sizes and spacing.

The roster self-marker refinement is published under `/opt/tracker/releases/roster-20261021-you/`, retaining `previous-web`. “[creator]” explicitly uses font weight 400. The current user receives bold “(you)” at the right edge instead of their roster photo; other players retain their photos. Lint, typecheck and production export pass. Browser checks confirmed weights 400/700, no self photo, and the other member's photo. Public checks confirm the published bundle.

The inline creator label and 10% larger community name/phase text were published as a web-only refinement under `/opt/tracker/releases/lobby-20261021-inline/`, retaining `previous-web`. Leave now submits directly, as explicitly requested. Local browser checks measured 37.4-point name text and 14.3-point phase text and verified that one click leaves a member's lobby without showing a confirmation. Lint, typecheck and production export passed; public HTTPS checks confirm the new bundle and the absence of the leave confirmation.

The subsequent lobby refinement is published under `/opt/tracker/releases/lobby-20261021-refined/`, with previous app/web and a verified database backup retained. The local backup is `.server-build/oracle-backups/before-lobby-2026-10-21.sqlite`. It adds community-visible profile photos, centered quoted names, role-aligned player rows, Copy code with a 2.5-second success message, and creator/member button layouts. Past rounds was removed. Private account snapshots remain excluded from community responses. Lint, typecheck, 86 tests and builds pass. Browser checks verified actual clipboard contents, message expiry, equal creator button widths, full-width member Leave and both roster photos. Public checks confirmed the current bundle, community photo projection and private-data isolation; temporary accounts were removed. Native clients need rebuilding for the new Expo Clipboard module.

The Competitive tab now displays the current lobby or round directly after creating/joining and after reopening the tab. Entry buttons and introductory rules disappear while in a community. The view keeps invite sharing, players, start/leave controls, relative chart and leaderboard. Repeated setup/account/sync prose and chart mode switches were removed. Past rounds remain available through a collapsed control; leave penalties remain in the confirmation.

Published as a web-only update under `/opt/tracker/releases/competitive-20261021-dashboard/`, with `previous-web` retained for rollback. No API or database replacement was needed. Lint, typecheck, 82 tests and production export passed. Local browser checks covered the initial page, create-to-tab transition, automatic participant updates, starting a round, navigation persistence and leave/cancel. Public HTTPS checks confirm the new bundle, removed status clutter, correct API URL and anonymous account access protection.

## Quit relapse update — 21 October 2026

Quit checkboxes now record one relapse per day, subtract the configured stock percentage and reset clean days. The editor accepts a clean-day interval of 1–365 days plus separate reward and penalty percentages of 0–100, including decimals. Completed calendar days without a recorded relapse count as clean. Each interval earns an automatic percentage reward, including offline days. Past relapse corrections recalculate milestones; ended runs stay ended. Previously recorded Quit successes retain their original positive gains, and clean-day counting begins when the new rules are enabled.

Deployed web and API together to Oracle under `/opt/tracker/releases/quit-20261021-relapse/`, retaining previous program files and a verified database backup. The downloaded backup is `.server-build/oracle-backups/before-quit-relapse-2026-10-21.sqlite`. Lint, typecheck, 80 tests, server build and production web export passed. Browser checks covered custom settings, relapse/undo and mobile layout. Public HTTPS checks verified the new bundle, affected routes, persistence of custom settings and signed relapse/milestone records, access protection and CORS. The temporary test account was deleted. Native packages were not published.

## Quit presets and Tracking — 21 October 2026

Quit creation/editing now offers separate Easy, Mid and Hard choices for rewards (+5%, +12%, +20%) and penalties (−5%, −12%, −20%). The clean-day interval remains editable. Previously saved custom amounts are preserved until a preset is chosen. The requested automatic-reward explanation paragraph was removed.

Tracking labels Quit streaks as clean days, shows the days remaining until the next reward, and explains clean/relapse colors. Open today, future, pre-creation and archived days remain neutral. Historical legacy Quit records count actual recorded successes. Today's open Quit does not reduce attribute percentages. The streak selector is reachable from Tracking.

Web and API deployed to Oracle at `/opt/tracker/releases/quit-20261021-presets/`, with previous files and a verified database backup retained. Local backup: `.server-build/oracle-backups/before-quit-presets-2026-10-21.sqlite`. Lint, typecheck, 82 tests, server build, web export, mobile/browser checks and public HTTPS checks passed. Temporary deployment account removed. Native packages were not published.

## Quit finish calendar — 21 October 2026

Daily progress no longer includes explanatory text. Today's Quit cell is green until a relapse is recorded, then red; undo restores green. Reward calculation still waits for completed days. A flag and day/month date identify the final day of the configured duration. Targets beyond the visible 28-day grid occupy its last future cell. Relapse does not extend the fixed deadline. After the final day ends, the objective is marked deleted and disappears from Home, Habits and Tracking, including after an offline return or reload. Manual deletion also removes the finish marker. Earned action history remains available. The duration label and rules reflect the fixed finish date.

Deployed web and API to `/opt/tracker/releases/quit-20261021-finish/`; previous program files and a verified database backup retained. Downloaded backup: `.server-build/oracle-backups/before-quit-finish-2026-10-21.sqlite`. Lint, typecheck, 84 tests, server build and web export passed. Mobile browser checks verified immediate green, the flag/date and removal of progress text. Public HTTPS checks verified the new bundle, expired objective sync, signed relapse records and clean-day reward persistence; temporary account removed. Native packages were not published.

## Compact daily progress and account position — 21 October 2026

Daily progress prefixes Quit objectives with `Quit:`. Calendars display only the required dates: habits through today (up to 28 historical days), Quit through its actual finish date. Rows contain seven equal-sized cells, with a partial final row and no extra outlined placeholders. A 10-day objective was verified as seven cells plus three, with the finish flag on the last date. The shared account/profile button sits 12 pixels lower, with corresponding title clearance for profile pictures.

Deployed web/API to `/opt/tracker/releases/quit-20261021-compact/`, retaining previous files and a verified database backup. Local backup: `.server-build/oracle-backups/before-quit-compact-2026-10-21.sqlite`. Lint, typecheck, 86 tests, server build, web export, mobile layout and public HTTPS checks passed. Native packages were not published.

## Shared Quit reward/penalty choices — 21 October 2026

The Quit name placeholder is Smoking. The description ends with: “Stay clean for the set duration and gain your set reward.” Three shared difficulty buttons set both percentages: Easy -5% | +10%, Mid -12% | +24%, Hard -20% | +40%. Easy is selected for new Quit objectives. Existing saved amounts remain unchanged until a shared choice is selected. Browser checks verified the Mid pair saves both values and all three pairs fit mobile buttons. Lint, typecheck and production web export passed.

Web-only deployment published at `/opt/tracker/releases/quit-20261021-shared/`, retaining `previous-web` and creating a verified server database backup. Public HTTPS checks confirmed the new bundle and description. The API and native packages were not changed by this deployment.

## Editor actions and activity streak — 21 October 2026

The editor heading is Penalty / Reward. Save and Delete share a row with equal height; Delete uses the account deletion palette. Tracking's streak has no caption or objective selector. It counts consecutive calendar days with at least one logged successful task or habit, once per day across objectives. An unfinished today preserves yesterday's streak. A fully missed day resets it. Automatic Quit rewards and relapse records do not increase this activity streak; per-objective clean-day calculations are unchanged.

Lint, typecheck, 88 tests, web export and mobile browser checks passed. Published web-only at `/opt/tracker/releases/quit-20261021-streak/`, retaining previous web files and a verified server database backup. Public HTTPS verified the new editor and caption-free activity streak bundle. Native packages and the API were not deployed.

## Same-day streak credit — 21 October 2026

The activity streak requires at least one positive task/habit completion logged on the actual calendar day, regardless of net stock loss from decay. Without a qualifying action today, Tracking shows zero and a short notice. A Quit relapse alone and automatic Quit rewards do not qualify. A recorded relapse does not cancel positive task/habit progress on that same day.

Completions now preserve their real recording timestamp separately from the effective history timestamp. Backfilled completions cannot recover a missed streak day. Finished-day credit is frozen: later historical undo cannot erase earned credit, while same-day undo removes that day's credit if no other qualifying completion remains. Legacy backfilled end-of-day timestamps are excluded. History and stock recalculation remain available.

Lint, typecheck, 92 tests, server build, web export and browser checks passed. The browser verified zero/notice before progress and one/no notice after a same-day task. Web and API deployed at `/opt/tracker/releases/quit-20261021-streak-credit/`, retaining previous files and a verified database backup. Downloaded backup `.server-build/oracle-backups/before-streak-credit-2026-10-21.sqlite` passed integrity checks. Public HTTPS verified the new bundle, recording timestamp persistence and rejection of invalid future recording timestamps. Temporary test account removed; API and Caddy are active. Native packages were not published.

## Remove zero-streak notice — 21 October 2026

Removed “No habit or task logged today. Streak is 0.” from Tracking. Streak calculations are unchanged. Lint, typecheck, web export and public bundle checks passed. Web-only update deployed to `/opt/tracker/releases/quit-20261021-no-notice/`, retaining previous web files and a verified server backup.

## Unified account access — 21 October 2026

The signed-out Account page now places Account name and Password directly below the title divider. Continue creates a new account name or checks the password for an existing name through `/authenticate`. The password field contains an eye toggle at its right edge, with a vertical strike when hidden. The two optional-account information lines sit below the form with subtle separation.

Web and API deployed to `/opt/tracker/releases/account-20261021-access/`, retaining previous app/web files and a verified database backup. Downloaded backup `.server-build/oracle-backups/before-account-access-2026-10-21.sqlite` passed integrity checks. Lint, typecheck, all 94 tests, server build and web export passed. Public HTTPS checks verified the current bundle, automatic creation/sign-in, incorrect-password rejection, secure cookies, shared progress, stale-write protection, account isolation and logout. Temporary test accounts were removed. The live browser verified both eye-toggle states. API and Caddy are active. Native packages were not published.

The subsequent web refinement left-aligns Continue and places all three information paragraphs below the divider, in the requested order: account access rules, synchronization across devices, optional account use. Published at `/opt/tracker/releases/account-20261021-copy/`, retaining previous web files and a verified server backup. Lint, typecheck and production export pass. The live mobile browser confirmed alignment and paragraph order.

Password limits and inline errors were deployed in web/API release `/opt/tracker/releases/account-20261021-errors/`, retaining previous program files and a verified database backup. Passwords now use 5–50 characters. Existing names with incorrect passwords return “Name already taken. Password incorrect.” Signed-out errors appear in red beside Continue. Lint, typecheck, 94 tests, server build and web export passed. Public checks verified length rejection, five-character sign-in and the exact error. The live 390-pixel browser confirmed its placement, wrapping and color. The temporary test account was removed. A concurrent web release also included these changes; its published content was verified.

## Page title sizes — 21 October 2026

Habits, Tracking and Competitive now share Tracking's responsive title size. Long main titles can wrap instead of shrinking independently. All shared subpage titles increased by 10%, from 48 to 52.8. Web-only deployment: /opt/tracker/releases/titles-20261021/. Previous web files and a verified database backup are retained. Lint, typecheck, production web export, design scan and public bundle verification passed. Live browser checks confirmed Tracking, Habits, Competitive and Account. Native packages were not published.


## Further subpage title increase — 21 October 2026

All shared subpage titles increased by another 10%, from 52.8 to 58.08. Main page title sizes are unchanged. Web deployed to /opt/tracker/releases/subtitles-20261021/ with previous web files and a verified database backup retained. Lint, typecheck, production export, design scan and public bundle checks passed. Native packages were not published.


## Competitive guest page — 21 October 2026

Logged-out Competitive now shows the title and divider above a centered account button, followed by “Log into your account or create one to use competitive.” The button and icon are 200% larger (three times their original dimensions). The top-right account button is hidden on this state; signed-in Competitive keeps its existing layout.

Web-only deployment: `/opt/tracker/releases/competitive-guest-20261021/`. Previous web files and a verified database backup are retained. Lint, typecheck, production web export and design scan passed. Live HTTPS browser checks verified the layout and navigation to Account; API and Caddy are active. Native packages were not published.

## Community chart — 21 October 2026

Published the community chart refinement as a web-only release under `/opt/tracker/releases/community-chart-20261021/`; `previous-web` retains the prior deployment. Leaderboard rows no longer select players. The chart shows every player at full opacity, with 20 unique membership colors and repeating solid, dotted and dashed strokes. It uses the Home/Tracking surface, Arial chart labels, curved paths, automatic bounds across all histories, shared timezone-aware time/date ticks and a right-edge N:OW label. Data changes render immediately without chart motion. Removed the index caption and selected-player detail text; community actions have 32 points of additional top spacing.

Lint, typecheck, 96 tests and production web export pass. A static fixture preview checked narrow/wide appearance with six players; automated tests cover 20 colors, line-style rotation, full-history bounds, immediate rescaling, single-point data, midnight labels and ten-day date labels. Public HTTPS verification confirms the exact exported bundle and API authentication protection. Native devices were not tested or rebuilt.

The community percentage-axis follow-up is published under `/opt/tracker/releases/community-percent-20261021/`, retaining `previous-web`. The y-axis now shows signed percentage change from each player's starting value. Initial bounds are -2% to +2%, centering 0%; bounds then automatically fit all gains and losses. Label margins include signs and percent units. Lint, typecheck, 96 tests, web export and narrow/wide static preview pass. Public HTTPS confirms the exact exported bundle, API authentication protection and active services. Native packages were not rebuilt.

The active-round end date is published under `/opt/tracker/releases/community-end-20261021/`, retaining `previous-web`. Hours remaining now include the absolute end month, day and 24-hour time in the configured planning timezone (for example, `24 hours left · Ends Oct 22, 16:00`). Lint, typecheck and production export pass. Narrow/wide static previews and public HTTPS bundle verification pass. Native packages were not rebuilt.

The subtle leave confirmation is published under `/opt/tracker/releases/community-leave-20261021/`, retaining `previous-web`. Leave community now reveals a compact inline prompt with Cancel and Leave. Active rounds mention the 10% stock loss; a lobby creator sees that leaving closes the lobby. Only the second Leave submits. Failed requests retain the prompt for retry. Offline state disables submission while still allowing Cancel. Lint, typecheck, web export, direct component interaction checks and narrow/wide static previews pass. Public HTTPS verification confirms the exact exported bundle and API authentication protection. Native packages were not rebuilt.

The additional Leave spacing is published under `/opt/tracker/releases/community-leave-spacing-20261021/`, retaining `previous-web`. Top margin above community actions increases from 32 to 64 points; inline confirmation stays with Leave. Lint, typecheck and web export pass. Public HTTPS verification confirms the exact exported bundle, 64-point margin, preserved confirmation and API authentication protection.

The optional absolute-price community chart is published under `/opt/tracker/releases/community-prices-20261021/`, retaining `previous-web`. Growth (%) remains the default. Prices ($) shows actual player values with compact dollar labels and automatic bounds. Price mode explains: “For curiosity only. Starting prices differ; rankings use percentage growth.” Switching back restores the signed percentage chart. Colors, all player lines, curves, instant updates, time labels and N:OW remain unchanged.

The deployment preserves the daily-progress update that went live during this task. An isolated earlier pricing build was checked but was not published. Final lint, typecheck, 107 tests and production export pass. Component interaction checks cover the default, both switches, dollar labels, explanatory copy and no server mutation. Static narrow/wide previews pass. Public HTTPS verification confirms the exact final bundle, both chart controls, explanatory text, current version-4 pricing logic and API authentication protection. Native packages were not rebuilt.

## Rolling Quit target and 28-cell cap — 21 October 2026

The Quit finish date now follows the most recent active relapse: counting restarts on the following day and requires the full selected clean-day duration. Undoing a relapse restores the corresponding earlier target. Expiry/removal occurs only after the shifted target ends. Previously removed objectives stay removed.

Daily progress never exceeds 28 dated cells in seven-column rows, and shorter goals still use only their required cells. If the target falls outside those displayed dates, a separate flag and “Finish beyond view: DD Mon” appear below the grid. The last displayed day is not flagged as the finish. Mobile/browser checks verified a 30-day target moving from 19 Nov to 20 Nov on relapse, today turning red, and the grid remaining four rows.

Lint, typecheck, 110 tests, server build, web export, browser checks and public HTTPS checks passed. Web/API deployed at `/opt/tracker/releases/quit-20261021-rolling-goal/`, retaining previous files and a verified database backup. Downloaded backup `.server-build/oracle-backups/before-rolling-goal-2026-10-21.sqlite` passed integrity checks. Native packages were not published.
