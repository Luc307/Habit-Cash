dd# Implementierungsstand — 16. Oktober 2026

Der lokale MVP-Kern ist implementiert. Die App verwendet echte Nutzerdaten; die Referenzboards bleiben Dokumentation mit fiktiven Werten. Ein kommerzieller Store-Release ist noch nicht abgeschlossen.

## Enthalten

- Einführung, eigene erste Handlung, ausdrücklicher Run-Start nach vollständigen Regeln; Tracking auch ohne Run.
- Home mit aktuellem Kurs, Tagesstützpunkten, automatischer Skala, Scrub, lesbarer Chartliste und heute offenen Handlungen.
- Habits und einmalige Tasks, Wochentage, Fälligkeit, Kategorien und Radarachsen; Editieren, Archivieren und Wiederherstellen. Planung und Task-Fälligkeitsänderungen ab morgen nach erstem Run, Titel sofort.
- Persistente Typ-/Kategoriefilter, vier Router-Tabs, Competitive ausschließlich „Under construction“.
- Versionierte Kursregeln, reale UTC-Zeitdifferenzen, linearer Verlust, exakter Nullpunkt, gemeinsames Tagesbudget über Runs, doppelte Abschlüsse verhindert, Replay nach Undo, freie Neustarts mit erhaltener Historie.
- Streak-Auswahl, 28-Tage-Attribute mit Zählern/Nennern, 13 abgeschlossene Wochen je Habit, lesbare Datumsdetails einschließlich aktueller Woche, Tageshistory und Run-Bilanzen.
- Share-Auswahl für aktuelle/vergangene Runs, 7D/30D/90D, Auto/From zero, identische SVG-Vorschau und PNG-Geometrie; keine Handlungstitel im Export. Echter PNG-Download im Web, native Sharesheet-Anbindung im Code.
- Settings mit Datenschutztext, JSON-Backup, validierter Importvorschau und atomarem Ersatz, expliziter Löschbestätigung. Keine importierbaren Kaufrechte.
- Lade-, Formularfehler-, Speicherfehler-/Retry-, leere und abgeschlossene Zustände. Kein Hintergrunddienst, keine dauernden Animationen, keine Analytics.

## Architektur

`src/domain/model.ts` enthält reine Regeln, Kalenderfunktionen und Aktionen. Die Zeit wird als Parameter übergeben. Planung verwendet eine stabile IANA-Zeitzone, Tagesgrenzen berücksichtigen Sommerzeit. Dieselbe Zone bleibt auch bei Neustarts bestehen; ein späterer Zonenwechsel ist nicht implementiert. Die Zone wird bei der ersten lokalen Einrichtung festgelegt. Das ist enger als die in MVP.md beschriebene Option, sie beim ersten Start beziehungsweise an einer späteren zulässigen Tagesgrenze neu festzulegen.

`src/data/storage.ts` speichert einen versionierten Zustandsdatensatz in einer SQLite-Transaktion. `storage.web.ts` verwendet eine echte IndexedDB-Readwrite-Transaktion. Jeder Schreibvorgang liest den aktuellen gespeicherten Bestand; Abschlüsse, Gewinne und Budget werden zusammen wirksam. Die UI bestätigt erst nach Commit. Bei Fehlern bleibt der vorige Bestand erhalten. Native SQLite-Web-Alpha/WASM ist deshalb nicht erforderlich.

`src/data/store.tsx` serialisiert UI-Aktionen. Beobachtete Zeit wird bei Aktionen, Wiederaufnahme und alle 30 Sekunden im Vordergrund gespeichert. Rückwärtslaufende Gerätezeit wird an der letzten gespeicherten Beobachtung begrenzt. Manipulationssicherheit wird nicht versprochen.

`src/data/validate.ts` prüft Schema, Referenzen, Zeitpunkte, Datumswerte, eindeutige Abschlüsse, Tagesgrenzen und zeitliche Kategorieabdeckung vor Ersatz. `files.ts`/`files.web.ts` trennen native Datei-/Share-APIs von Browser-Downloads. Native Kernfunktionen benötigen kein Netz; eine offline ladbare Web-App-Shell/Service Worker wurde nicht gebaut.

Die Bibliothek und der Editor zeigen die neueste geplante Version; Home und Tracking verwenden das zum jeweiligen Datum gültige Modell. Historische Titel werden bei Umbenennung aktualisiert, historische Planung/Kategorie-/Achsenzuordnung bleiben erhalten.

## Nachweise

Ausgeführt auf Windows mit Node 24.20.0 und Expo SDK 57:

- `npm.cmd test`: 15/15 Fachtests bestanden. Enthält die $121-Referenz, Tagescap, Neustartbudget, Doppeltap, nullgenauen Ablauf, Undo-Replay, Sommerzeit, Uhr-Rückstellung, Planänderungen, Task-Fälligkeit und Importfehler.
- `npm.cmd run lint`: bestanden.
- `npm.cmd run typecheck`: bestanden.
- `npx.cmd expo-doctor`: 21/21 Checks bestanden.
- `npx.cmd expo export --platform web`: bestanden.
- `npx.cmd expo export --platform android --platform ios`: beide Hermes-JavaScript-Bundles erfolgreich exportiert. Das ersetzt keinen nativen Build und keinen Gerätetest.
- Impeccable-Detektor einmal über die zentralen RN-Oberflächen: keine Funde. Die Prüfung ersetzt keine native Accessibility-Abnahme.

Echte Expo-App über `http://localhost:8081` im Codex-Browser bedient: leere Einführung; ungültiger/erfolgreicher Editor; eigenes Habit, Task mit heutiger Fälligkeit und eigene Kategorie; bewusster Run-Start; +$6 nach gespeichertem Abschluss; Undo und Reload; unabhängige Filter mit mindestens einem aktiven Typ; persistenter Filter bei Tabwechsel; leere Kategorie; Tracking aus echten Daten; beide Share-Skalen; gespeicherte Share-Auswahl nach Reload; tatsächlicher PNG-Download; JSON-Export, Importvorschau, bestätigter Import und Reload; ungültiger Import ohne Ersatz. Nach den Laufzeitkorrekturen zeigte die Browserkonsole beim Reload keine Fehler/Warnungen.

Hauptseiten bei 320/390/430/768/1280 Pixeln geprüft, bei 320 Home/Bibliothek, bei den übrigen Breiten alle drei Hauptseiten. Wurzelbreite entspricht der Viewportbreite. Bilder unter `.impeccable/review/` zeigen Home, Bibliothek, Tracking oben/Mitte/unten, beide Share-Skalen, leeren Filter und ungültigen Import. Die Daten in diesen Aufnahmen wurden eigens für die Prüfung eingegeben. Der heruntergeladene PNG-Export wurde tatsächlich erzeugt, nicht aus einem Referenzboard übernommen.

Unabhängige Abschlussprüfung: drei Funde korrigiert und erneut bewertet — temporale Kategorieabdeckung beim Import, Task-Fälligkeit ab morgen, rechts ausgerichtete Bibliotheks-Chevrons. Ergebnis `ship` für diese drei Korrekturen; keine native oder kommerzielle Freigabe.

## Offene Release-Arbeit

1. **Ads/IAP sind nicht implementiert.** Keine Provider-SDKs initialisieren, keine Fake-Zahlung, keine Ad-Impressionen. Settings erklären die fehlende Verfügbarkeit. Erforderlich sind Auswahl/Konfiguration eines passenden Anbieters, echte nicht verbrauchbare Store-Produkte, lokale Store-Preise, Kaufprüfung/Restore/Refund, Alters-/Consent-Behandlung und Sandbox-Nachweise. Ein boolescher Importwert ersetzt keinen Kaufbeleg.
2. Native Builds und Tests auf iOS/Android: SQLite-Neustart/Offline, Dateien, Sharing, Safe Areas, Hardware-Zurück, Tastatur, native Schrift/Emoji, Screenreader und große dynamische Schrift. EAS-Profile sind vorbereitet; Bundle-/Paketkennungen und Signierung sind vor dem ersten Build zu klären. Kein Cloud-Build, keine Veröffentlichung ausgelöst.
3. Vollständiges Löschen, erzwungener echter Speicher-/Quota-Ausfall und mehrere gleichzeitig geöffnete Browser-Tabs wurden nicht im UI destruktiv getestet. Transaktionen/Retry sind implementiert; native Fehlerabnahme bleibt notwendig.
4. Performance auf echten Release-Geräten und die moderierten Verständnistests aus MVP.md sind noch auszuführen. Es gibt keine gemessene Startzeit-/FPS-/Retention-Zusage.
5. Bestehende Dependency-Advisories bleiben offen: `npm audit` zählt 19 betroffene Pakete, 3 moderate/16 high. Der zusätzliche Eintrag für `react-native-view-shot` erbt die vorhandene React-Native/Metro-Kette. Keine SDK-Downgrades oder `audit fix --force` vorgenommen.

Vorhandene Produkt-/Designdokumentation und vorherige Workspace-Änderungen wurden nicht zurückgesetzt. Alle Änderungen sind lokal, ohne Commit, Push oder Store-Einreichung.
