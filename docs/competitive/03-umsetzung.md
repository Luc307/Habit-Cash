# Kleine Umsetzungsschritte

## Bestehenden Code nutzen

`src/app/(tabs)/competitive.tsx` ist der Einstieg. `src/domain/model.ts` enthält deterministische Kursberechnung und gespeicherte Abschlussereignisse. `src/components/charts.tsx` liefert die bestehende Chartgestaltung, bisher für eine Serie; mehrere Serien werden erst für Competitive ergänzt. `src/data/store.tsx` und die bestehenden SQLite-/IndexedDB-Speicher bleiben die lokale Grundlage.

Neue Unteransichten kommen bei Umsetzung nach `src/app/competitive/`, etwa `create.tsx`, `join.tsx`, `community.tsx` und `result.tsx`. Wiederverwendbare Komponenten und Serverzugriffe liegen außerhalb des Route-Verzeichnisses. Der Tab-Platzhalter bleibt bis dahin unverändert. Keine Konten-, Netzwerk- oder Serverbibliothek wird für diesen Plan installiert.

## Daten auf dem Server

| Datensatz | Minimaler Inhalt |
|---|---|
| Profil | Konto-ID, Anzeigename, optionales Profilbild |
| Community | ID, Name, Code, Ersteller-ID, Dauer, Status `lobby/active/finished/cancelled`, Start, Ende, Regelversion |
| Mitgliedschaft | Community-ID, Konto-ID, Beitritt, Status, Austritt, Startbasis, persönliche Run-ID, Endwert, Endfortschritt, Rang |
| Kursereignis | eindeutige Ereignis-ID, Konto-ID, Run-ID, Aktions-ID, Typ Abschluss/Undo, Schwierigkeit, Serverzeit, vorherige/aktuelle Version |
| Kursfolge | eindeutige Kombination Community/Konto/Grund, Faktor, Ziel-Run, Betrag, angewendet am |

Die Datenbank erzwingt genau eine offene Mitgliedschaft je Konto, auch in Lobbys. Erstellen und automatischer Beitritt sind eine Transaktion. Join, Start, Austritt und Ergebnisberechnung sperren den betroffenen Rundenzustand während der Transaktion. Codekollisionen werden serverseitig neu erzeugt. Codes sind zufällig und nicht fortlaufend; Rate-Limits verhindern massenhaftes Raten.

Mitglieder sehen Profile und Kursdaten derselben Community, keine E-Mail-Adressen oder privaten Habit-Titel. Fremde Nichtmitglieder sehen über den Code höchstens die Join-Vorschau. Kontolöschung anonymisiert historische Ergebnisse; Verarbeitung und Aufbewahrung werden vor Release festgelegt.

## Arbeitspakete mit überprüfbarem Ende

### 1. Konto und verlässliche Kursereignisse

Einen Backendanbieter mit Konten, Datenbank und Serverfunktionen auswählen. Auswahl und Kosten sind vor einer externen Einrichtung separat zu klären. Erst dann passende aktuelle Anbieter- und Expo-SDK-Dokumentation lesen. Authentifizierung, sichere Sitzung, Abmelden und Kontolöschung implementieren. Server verwaltet den für Competitive maßgeblichen persönlichen Kurs. Konto mit bestehendem lokalem Run einmalig abgleichen; lokale Backups dürfen keine Serverwerte überschreiben. Konflikte zeigen und auflösen, ohne lokale Daten stillschweigend zu löschen.

Abnahme: Sitzung bleibt erhalten; Konto A sieht keine privaten Daten von B; importierte Backups erhöhen keinen Wettbewerbswert; Duplikate und manipulierte Uhrzeiten erzeugen keinen Zusatzgewinn.

### 2. Lobby und Mitgliedschaft

Erstellen mit zwei Feldern, Code erzeugen, Vorschau und Beitritt, Lobby, kostenloser Lobby-Austritt und Ersteller-Start ergänzen. Start braucht mindestens zwei aktuell bestätigte Mitglieder mit aktivem positivem Run. Keine freie Rollenverwaltung.

Abnahme: Gleichzeitige Join-Anfragen können keine zweite Community-Mitgliedschaft erzeugen. Doppelte Create-Anfrage erzeugt keine zwei Lobbys. Fremde Mitglieder können nicht starten. Start/Austritt im selben Moment hinterlassen einen konsistenten Zustand. Nach Start ist Join gesperrt. Ersteller-Austritt vor Start schließt die Lobby ohne Strafe.

### 3. Vergleichsansicht

Startbasis für alle in einer Transaktion speichern. Relative Serien, absolute Serien, Profil-/Spielerliste und Fortschritt aus demselben bestätigten Stand laden. Zunächst beim Öffnen, Zurückkehren in den Vordergrund und manuellen Aktualisieren abrufen. Einen während der sichtbaren aktiven Runde begrenzten Aktualisierungstakt vorsehen; Hintergrundabfragen vermeiden. Realtime erst ergänzen, wenn gemessene Aktualisierungsanforderungen es brauchen.

Abnahme: 200 nach 250 schlägt 800 nach 880. Beide Linien starten relativ bei Index 100. Umschalten verändert keinen Rang. Offline zeigt Zeitstempel und ausstehende Abschlüsse. Gleiche Ereignisse liefern auf zwei Geräten denselben Kurs. Chartpunkte werden für lange Runden auf ein begrenztes Darstellungsbudget reduziert, ohne Start, Ende oder Rangfolge zu verändern.

### 4. Austritt und Abschluss

Austritt mit Vorschau und einmaliger −10%-Kursfolge implementieren. Serverjob beendet Runden auch ohne offene App; Abruf kann fehlende Finalisierung zusätzlich idempotent anstoßen. Endrang vor Bonus berechnen, +30% einmalig anwenden, Mitgliedschaft freigeben und Ergebnisansicht speichern. Kursfolgen und Abschlussstatus dürfen nach einem Verbindungsabbruch nicht auseinanderlaufen.

Abnahme: Wiederholter Austritt bestraft einmal. Wiederholtes Finalisieren belohnt einmal. Clientzeit verändert Endzeit nicht. Gleichstände und weniger als zwei verbleibende Personen folgen den Regeln. Austritt nach Ablauf kostet nichts. Bonus verändert keinen eingefrorenen Rang. Ein beendeter Run bleibt beendet.

### 5. Mobile Abnahme

Lint, Typecheck und gezielte Domain-/Servertests ausführen. Zwei Konten auf zwei Geräten durch Create, Join, Start, Fortschritt, Austritt und Ablauf führen. 320/390/430 px, dynamische Schrift, Screenreader, Offline, erneutes Anmelden, Neustart und langsame Antworten prüfen. Profilbilder, Charts und Listener auf Android und iOS auf Speicherbedarf und Reaktionszeit prüfen. Erst mit echten Serverergebnissen den Tab-Platzhalter ersetzen.

## Bewusst außerhalb Version 1

Chat, öffentliche Community-Suche, Adminwerkzeuge, Kicks, mehrere parallele Mitgliedschaften, komplexe Preisstaffeln, Echtgeld, automatische Code-Nachrichten und saisonale Turniere. Der Ersteller stellt nur Name/Dauer ein und entscheidet später über den Start; Bonus und Strafe sind feste Regeln.

## Quellen für die spätere API-Arbeit

Projektstand: Expo `~57.0.29`. Vor jeder API-Implementierung Paketversion erneut prüfen. [SDK 57](https://docs.expo.dev/versions/v57.0.0/), [Expo-Dokumentindex](https://docs.expo.dev/llms.txt) und [Expo Router](https://docs.expo.dev/router/introduction/) sind die Einstiegspunkte. Dieser Plan setzt keinen noch nicht ausgewählten Backendanbieter oder bereits eingerichteten Dienst voraus.
