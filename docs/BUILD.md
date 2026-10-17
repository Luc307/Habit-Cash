# Build — Umsetzung durch den nächsten Agenten

## Ausgangslage und Arbeitsregeln

Aktuell Expo ~57.0.29, React Native 0.86.3, React 19.2.3, Expo Router ~57.0.27; npm/package-lock.json. Hauptversion vor Änderungen erneut lesen. Die App besteht derzeit aus einer kleinen Router-Basis, nicht aus den gezeichneten Screens. Vorhandene Änderungen außerhalb docs nicht überschreiben.

AGENTS.md ist verbindlich: versionierte Expo-Referenz vor Expo-/RN-API-Arbeit lesen, ansonsten llms.txt und konkrete Themenseite. Abhängigkeiten mit `npx expo install <package>`; bei künftigem bun.lock bunx verwenden. Keine nativen ios/android-Verzeichnisse von Hand erzeugen/bearbeiten; App-Konfiguration/Plugins und EAS nutzen.

[SDK 57](https://docs.expo.dev/versions/v57.0.0/) · [Dokumentationsindex](https://docs.expo.dev/llms.txt) · [Web](https://docs.expo.dev/workflow/web/) · [IAP](https://docs.expo.dev/guides/in-app-purchases/).

## Kleine Architektur

Expo Router in src/app/: Tab-Layout mit Home, Habits, Tracking, Competitive; Stack-Unteransichten für Einführung, Editor, History/Streak/Attributes, Settings, Run-Bilanz und Share. Komponenten, Fachlogik und Speicher außerhalb src/app/. Kein zweites Web-Frontend neben der mobilen App.

- src/components/: Screen-Rahmen, Header/Preis, Divider, Kachel, Filter, Chart, Radar, Heatmap.
- src/domain/: Typen, Regelversion, reine Kurs-/Tagesplan-/Streak-/Quotenfunktionen, Tests.
- src/data/: persistenter Speicher, atomare Aktionen, Schema-Versionen, Export/Import.
- src/features/: nur bei Bedarf geteilte Screenlogik; keine Ordner ohne Inhalt.
- src/theme/: wenige Tokens aus DESIGN.md.
- Plattformabhängige Ads/Käufe/Dateiteilen hinter schmalen Adaptern, keine native SDK-Initialisierung im Web.

React-eigene Zustandsmittel reichen zunächst. Keine neue State-, Chart- oder Animationsbibliothek ohne konkreten Bedarf. Für kleine Vektorcharts SDK-kompatibles react-native-svg prüfen; Geometrie aus tatsächlicher Layoutbreite ableiten. Keine HTML-/SVG-Gesamtbilder als Screen-Ersatz.

## Persistenz und Datenmodell

Native strukturierte Daten: expo-sqlite bevorzugt. Web-Unterstützung laut [SDK-57-Dokumentation](https://docs.expo.dev/versions/v57.0.0/sdk/sqlite/) alpha, benötigt WASM/SharedArrayBuffer-Konfiguration. Zuerst Persistenz auf echtem Expo-Web prüfen. Falls diese Konfiguration nicht zuverlässig passt, kleiner IndexedDB-Adapter mit gleichem Vertrag; kein In-Memory-Web-Fake. Fehler sichtbar, atomare Aktionen auf beiden Plattformen.

| Daten | Benötigte Felder/Invariante |
|---|---|
| Regelversion | Start, Verlust, Gewinn, Tageslimit; im Run eingefroren |
| Run | ID, Start-UTC, Zone, Regelversion, Status, exakter berechneter Endzeitpunkt |
| Habit / Task | stabile ID, Typ, Titel, Kategorie, Erstellung, Archivierung; Task-Fälligkeit |
| Planversion | Habit-ID, Wochentage, gültig ab Datum; Änderungen ab morgen |
| Kategorie | stabile ID, Name, versionierte Radarzuordnung |
| Tagesplan | Datum, Zone, UTC-Grenzen, geplante IDs, damalige Zuordnungen; immutable |
| Abschluss | ID, Item-ID/Typ, Plan-/Tagesbezug, UTC, Rücknahme, zugehöriger Run oder null |
| Indexereignis | Abschluss-ID, tatsächlicher Gewinn, Reihenfolge; Ableitung reproduzierbar |
| Einstellungen | Datenversion, ausgewähltes Habit/Run, Filter, Share-Zeitraum/Y-Skala |
| Kauf-/Consent-Cache | Anbieterstatus/letzter Abgleich; getrennt von importierbaren Nutzerdaten |

Constraints gegen doppelte Habit-/Datums- oder Task-Abschlüsse. Abschlüsse, Budget und Kursereignis in einer Transaktion speichern; UI bestätigt erst nach Erfolg. Tagesbudget unabhängig von Run-Neustarts. Alte Pläne nicht aus heutigen Einstellungen rekonstruieren. Tagespläne bei Rückkehr auch für ausgelassene Tage aus damals gültigen Versionen erzeugen.

Zeitquelle injizierbar, damit Stunden, Sommerzeit und Nullpunkt deterministisch prüfbar sind. Vordergrund aktualisiert nur die sichtbare Zahl in sinnvoller Frequenz; kein vollständiger Historien-Replay je Frame. Wiederaufnahme berechnet korrekten aktuellen Stand. Gleiche Ereignisse erzeugen in UI, History und Export dieselben Werte.

Undo aus MVP.md chronologisch neu auswerten. Keine Wiederbelebung abgeschlossener Runs. Migrationen versionieren; fehlgeschlagener Import/Save erhält bisherigen Bestand. Validierter Import ersetzt erst nach Vorschau/Bestätigung atomar; Backup und Schema-/Referenzprüfung. Kaufrechte/Einwilligung nicht aus JSON übernehmen.

## Werbe- und Kaufadapter

Vor Integration aktuelle SDK-/Expo-Kompatibilität prüfen und Auswahl kurz dokumentieren. Expo nennt unter anderem expo-iap und react-native-purchases; nur **einen** passenden Weg wählen. Nicht verbrauchbares Remove-ads-Produkt, keine Abo-Infrastruktur. Native Käufe benötigen Development Builds; Expo Go und Browser ersetzen keine Store-Sandbox.

Kaufzustände: unknown, free, pending, verified ad-free, error, revoked. Unbekannt/ausstehend: keine Werbung anfordern; Fehler verhindert Kerntracking nicht. Verifizierten Offline-Cache nach Anbieterempfehlung behandeln, Restore/Refund abgleichen. Nach Kauf Slots entfernen und weitere Requests stoppen. Frei editierbarer lokaler Boolean ist kein Kaufbeleg.

Ads erst nach geklärtem Kaufstatus und zulässigem Alters-/Consent-Zustand initialisieren. Vor öffentlicher Beta Startländer, altersgeeignete Auslieferung, Anbieter und ausgeschlossene Kategorien konkret konfigurieren; nicht “global compliant” behaupten. Keine Titel/Leistungsdaten weitergeben. SDK-Ausfall lässt freien Kern bestehen. Provider-Test-IDs in Entwicklung; keine echten Ad-Impressionen zum Testen erzeugen.

Web: Kernablauf voll funktionsfähig. Native Store-/Ad-Funktionen zeigen ehrliche Plattformverfügbarkeit; injizierbare Testadapter nur in Tests/Entwicklung. Sharing bietet bei fehlendem nativen Sharesheet einen echten Bilddownload. Keine Fake-Kaufbestätigung. Keine Schlüssel/Store-Zugangsdaten im Repository.

## Implementierung in fünf fertigen Schritten

1. **Vertikaler Kern:** Regeln und Speicher, erste Einrichtung/Run, echtes Habit + Task erstellen, abschließen, Reload erhält Stand. Rechentests und Save-Fehler prüfen.
2. **Hauptseiten:** Tokens/Typografie, responsive Navigation, Home-Kurve und Aufgaben, Bibliothek mit Editor/Filtern. Browser bei 390 und 320 px prüfen, Design früh vergleichen.
3. **Tracking:** Streak/Details, Radar/Quoten, 13-Wochen-Matrizen, History, Share mit beiden Y-Modi und Zeitraum. Keine Demo-Werte in Produktion.
4. **Abschluss der Kernfunktionen:** Run-Ende/Neustart, Undo, Archive, Settings, Import/Export/Löschen, leere/Fehler-/Offline-Zustände, Reduce Motion und Accessibility. Gesamten Browser-Prüfpfad ausführen.
5. **Kommerzieller Abschluss:** echte Ads/IAP integrieren, native Development Builds/Sandboxes, Datenschutz-/Store-Angaben, Performance und Geräteabnahme. Fehlende externe Zugangsdaten getrennt nennen; Kernarbeit trotzdem fertigstellen.

Kein Aufhören nach statischen Screens. Nach jedem sinnvollen Schritt relevante Tests, Lint/Typecheck; nach bestandenem Nachweis weiter zum nächsten Schritt, ohne unnötige Architektur- oder Testschleifen.

## Kommandos

```powershell
npm run web -- --port 8081
npm run lint
npm run typecheck
npx expo-doctor
npx expo export --platform web
```

Web-Skript startet die **echte Expo-App** über expo start --web. Fehlt npm/npx im PATH, vorhandene lokale CLIs direkt ausführen, z.B. `node node_modules/expo/bin/cli start --web --port 8081`, `node node_modules/eslint/bin/eslint.js .`, `node node_modules/typescript/bin/tsc --noEmit`. Tests nicht als bestanden melden, wenn Tool/Browser/Build fehlt. Native Builds gemäß aktueller EAS-Dokumentation mit `npx eas-cli@latest build --profile development`; keine Veröffentlichung ohne expliziten Auftrag.
