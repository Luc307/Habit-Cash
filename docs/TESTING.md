# Abnahme — Verhalten, Design und echte Expo-Tests

Dies ist der Prüfplan für die folgende Implementierung. **Die Dokumentboards sind keine getestete App.** Ergebnisse mit Datum, Plattform, Befehlen, Screenshots und konkreten Blockern nach Durchführung hier ergänzen.

## Automatisierte Fachlogik

Zeitquelle kontrollieren, keine echten langen Wartezeiten. Sinnvolle Unit-/Integrationstests für:

| Fall | Erwartung |
|---|---|
| Start, 1 h, 24 h ohne Abschluss | 100 / 99,5 / 88 |
| Ein Abschluss nach 1 h | 105,5 |
| Vier bzw. fünf Abschlüsse zur selben Zeit | +24 / weiter +24; fünfter bleibt erfasst |
| Doppeltap, Reload, gleichzeitige Saves | genau ein gültiger Abschluss/Gewinn |
| 200 h ohne Abschluss | 0, Endzeit exakt; Abschluss genau dann/nachher belebt nicht |
| Positiver Rest unter 0,01 | kein vorzeitiges $0.00/Run-Ende |
| Mehrere Tage offline | gleiche Werte/Endzeit wie chronologische Berechnung |
| Neustart am selben Tag | gemeinsame bereits verbrauchte Tagesgrenze bleibt |
| Undo vor/bei Budgetgrenze | korrekter Replay, keine verwaisten Gewinne |
| Undo deckt Nullpunkt auf | bestätigte Konsequenz, Ende korrekt; keine spätere Wiederbelebung |
| Neue/umgeplante/archivierte Habits | heutige/alte Snapshots erhalten; morgen korrekt |
| Sommerzeit, Mitternacht, Reise, Uhr zurück | reale Stunden, eindeutige Pläne/Budgets, kein Zeitgeschenk |
| Streak mit Ruhetag/heute offen | freie Tage neutral, offener heutiger Termin bricht nicht vorzeitig |
| Radar/Heatmap ohne Nenner | No data; keine erfundene Quote |
| Import-/Save-Fehler | alter Zustand vollständig erhalten; keine falsche Erfolgsmeldung |

Zusätzlich Fixture aus MVP.md bis 121 durchrechnen. Mathematische Chartpunkte und Kurve enthalten alle Daten und keine zusätzlichen Extrema. Gleiche gespeicherte Ereignisse liefern gleiche Werte in Home/History/Share.

## Verbindlicher Browser-Test

Lokalen Expo-Server starten, **tatsächlich im Browser öffnen und bedienen**; vorhandene Browser-/Computer-Use-Werkzeuge verwenden. Screenshot des statischen SVG oder bloßes HTTP 200 genügt nicht. Gleiche RN-Screens wie auf Mobilgeräten, kein gesondertes Web-Demo.

1. Mit leerem Speicher öffnen: ehrliche Einführung/Start, keine erfundene Vergangenheit.
2. Habit mit Tagen und Task mit heutiger Fälligkeit erstellen; eigene Kategorie anlegen/zuordnen. Formularfehler und Tastatur testen.
3. Run starten, Tageshandlung abschließen: gespeicherter Gewinn, Checkbox, History stimmen. Doppeltap bleibt einmal. Undo und Reload prüfen.
4. Tasks/Habits einzeln/gemeinsam und Kategorie filtern; mindestens ein Typ bleibt aktiv, Tabwechsel erhält Auswahl. Settings und Edit/Archive funktionieren.
5. Home: Preis/$ gleiche Größe und Dicke, keine Überlappung, Auto-Skala zeigt Schwankungen ohne erzwungene Null. Scrub kehrt zum aktuellen Wert zurück.
6. Tracking: Zahl + natives farbiges Emoji mit Schatten; Reihenfolge Streak → Attributes → Completion → Share. Details, Heatmap-Datum, Quoten und History aus denselben Daten.
7. 7D/30D/90D wechseln; Auto ↔ From zero. Null bei letzterem sichtbar, keine Änderung der Daten, Home bleibt Auto. Einstellung über Tabwechsel/Reload erhalten. Exportbild entspricht Vorschau und enthält echten Zeitraum/Skala, keine Habit-Titel.
8. Kontrollierte Testzeit/Fixtures nutzen, um Cap, verpassten Tag, fehlende Daten, Einzelpunkt, leere Filter, Save-Fehler und Run-Ende zu prüfen. Neustart kostenlos, frühere History bleibt. Testzeit nur in klarer Entwicklungsumgebung.
9. Offline/Reload: echte Persistenz, kein Verlust von Daten; Ad-/Store-Ausfall blockiert nichts. Web-Kauf ausdrücklich nicht verfügbar, Bildexport tatsächlich nutzbar.
10. Export → validierter Import, kaputte Datei/ungültige Referenz, Abbruch vor Ersatz, bestätigtes lokales Löschen prüfen. Kaufrechte nicht importierbar.
11. Competitive öffnet ausschließlich Under construction, Back und alle vier Tabs funktionieren.
12. Konsole/Netzwerk auf Laufzeitfehler prüfen. Tastatur/Focus, große Schrift, Reduce Motion und lesbare Chart-/Kalenderalternativen prüfen.

**Viewportmatrix:** 320×740, 390×844, 430×932, 768×1024, 1280×900. Bei jedem Hauptscreen und langem Tracking keine horizontale Seitenüberbreite, abgeschnittene Preise/Labels oder überdeckte Inhalte. Kleine Breiten und große Schrift zusätzlich kombinieren. Browser-Dark/Light-Systemeinstellung darf den festgelegten dunklen MVP nicht ungewollt ändern.

Screenshots mindestens: drei Hauptseiten bei 390 px, Home/Habits bei 320 px, vollständiges Tracking, beide Y-Modi mit identischen Daten, großer Browser, ein Empty- und Error-Zustand. Mit DESIGN.md/Boards vergleichen; Abweichungen korrigieren und erneut gezielt prüfen.

## Native Funktionsabnahme

Browser ersetzt keine iOS-/Android-Prüfung. Auf beiden Plattformen in Development/Release Builds: Safe Areas, Zurück/Keyboard, native Emoji-Schrift, echte persistente Daten nach Neustart, Offline-Rückkehr, Bildteilen und Dateiimport/-export. Kein fix eingebettetes Windows-Emoji verwenden.

Store-Sandbox: Kauf/Abbruch/pending/Fehler, Restore nach Neuinstallation, Refund/Revocation, verifizierter Offline-Cache, fehlender Store. Kein Abo, keine Kaufübertragung zwischen Stores zusagen. Nach Kauf weder Ad-Slot noch neue Anfrage.

Werbung mit Test-IDs: kein Request vor zulässigem Alter-/Consent-/Kaufstatus; keine Ads auf ausgeschlossenen Screens; Cap, kein Fill, Offline, Kauf während Ad-Anzeige. Provider-/Consent-Konfiguration und Startländer vor Freigabe prüfen. Ungetestete kommerzielle Integration nicht als fertigen Release melden.

## Performance und psychologische Abnahme

Arbeitsziele, keine bereits gemessenen Werte: Release-Start p95 ≤2 s, Save/Check-Feedback p95 ≤100 ms auf benannten Testgeräten; flüssiges Scrollen bei 60 Hz. Mindestens 20 Kaltstarts, 100 Abschlüsse, zehn Habits und 24 Monate Historie prüfen. Preisaktualisierung darf nicht dauernd alle Matrizen/Charts neu rendern. Gerät/OS/Buildmodus und Messmethode protokollieren; Browser-Devwerte nicht als native Release-Messung ausgeben.

Verständnistest aus MVP.md: Nutzer finden nächste Handlung und Verlauf, erklären Verlust/Limit/Nullpunkt, verstehen fiktiven Geldwert und Radar. Kein Schlafverzicht, keine Beschämung oder bezahlte Rettung. Bei deutlichem Druck trotz wenig sinnvoller Handlung Mechanik vor Skalierung überprüfen.

## Done bedeutet

- Alle in Scope beschriebenen Kernabläufe funktionieren mit echten Daten, einschließlich leeren/Fehlerzuständen.
- Design stimmt sichtbar, responsiv und zugänglich; wenige einfache Animationen.
- Fachtests, Lint, Typecheck und Web-Export bestanden; Browser-Test tatsächlich durchgeführt und belegt.
- Native/kommerzielle Tests bestanden **oder präzise als externer Blocker ausgewiesen**. Dann darf der lokale Kern als fertig gelten, der kommerzielle Store-Release weiterhin nicht.
- Kurze Übergabe mit Änderungen, Testnachweisen und offenen externen Schritten; keine Platzhalterlogik als fertige Funktion verkaufen.

## Nachweis dieses Dokumentationsauftrags

Nur die statischen Dokumentreferenzen und Übergabe wurden bearbeitet. Lint/Typecheck und Dokumentkonsistenz werden bei Abschluss geprüft. Keine MVP-Funktion, native Performance, Werbung oder Zahlung wurde dadurch implementiert oder getestet.

Dokumentationsprüfung am 16.10.2026: sechs Boards neu gerendert und visuell geprüft; interne Links auf vorhandene Ziele geprüft. Fallback-ZIP vollständig mit Originaldateien verglichen, alle 24 SHA-256-Manifestwerte bestätigt. Repository-Lint und Typecheck bestanden (lokale CLIs). Dies ist ausschließlich ein Dokumentationsnachweis; der oben beschriebene App-/Browser-/Native-Prüfplan bleibt für die Implementierung offen.

## Implementierungsnachweis am 16.10.2026

Der lokale Kern ist inzwischen umgesetzt. Ausgeführte Kommandos, tatsächliche Browserabläufe, Screenshots und präzise offene native/kommerzielle Prüfungen stehen in [IMPLEMENTATION.md](IMPLEMENTATION.md). Automatisiert: 15/15 Fachtests, Lint, Typecheck, 21/21 Expo-Doctor-Checks sowie Web-/Android-/iOS-JavaScript-Export bestanden. Nicht mit nativen Geräte- oder Store-Sandbox-Tests gleichsetzen.
