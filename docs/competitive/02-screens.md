# Screens und Zustände

## Einstieg und Lobby

Competitive bleibt der vierte Tab. Ohne Konto sieht man eine kurze Erklärung sowie „Anmelden“ und „Konto erstellen“. Authentifizierung wird vor Erstellen oder Beitreten abgeschlossen. Ohne Internet erscheint ein verständlicher Offline-Zustand mit „Erneut versuchen“. Lokales Tracking bleibt erreichbar.

Ohne Community stehen zwei Aktionen bereit: „Community erstellen“ und „Mit Code beitreten“. Erstellen enthält ausschließlich Name und Dauer. Danach zeigt die Lobby Name, Dauer, Code mit Teilen/Kopieren und Mitglieder. Das Teilen öffnet den Systemdialog; keine automatische Nachricht.

Beitreten normalisiert Leerzeichen und Groß-/Kleinschreibung. Vor dem verbindlichen Beitritt zeigt eine Vorschau Name, Dauer und Mitgliederzahl. Falscher Code, bereits gestartete Runde und vorhandene Mitgliedschaft haben eigene Fehlermeldungen. Nach einem Netzwerkfehler zeigt erst der bestätigte Serverstand den erfolgreichen Beitritt.

Nur der Ersteller sieht „Runde starten“. Bei weniger als zwei Mitgliedern ist die Aktion deaktiviert, mit sichtbarer Erklärung. Bei zwei oder mehr Mitgliedern entscheidet der Ersteller über den Start. Alle anderen sehen „Warten auf Start“. Beim Start wird die Mitgliedschaftsliste atomar eingefroren. Das Tag `[creator]` bleibt sichtbar, erzeugt aber nach dem Start keine Sonderrechte.

![Entwurf für Einstieg, Erstellen und Lobby](visuals/01-einstieg.png)

## Laufende Runde

Reihenfolge auf dem Phone:

1. Community-Name, verbleibende Zeit und Code als ruhige Metadaten.
2. Umschalter „Relativ / Absolut“, standardmäßig Relativ.
3. Großer gemeinsamer Linienchart mit allen Teilnehmern und deutlich beschrifteten Achsen.
4. Einfache Spielerliste: Profilbild oder Initialen, Name, `[creator]` falls zutreffend, Kurs und relativer Fortschritt. Eigenen Eintrag mit „Du“ markieren.
5. „Community verlassen“ mit sichtbarer Folge „−10% auf deinen aktuellen Kurs“.

Relative Ansicht nutzt Indexwerte ab 100. Unterschiedliche Strichmuster und direkte Namen ergänzen Farben; Information hängt nicht allein an Farbe. Auswahl eines Spielers hebt dessen Linie hervor und zeigt Zeitpunkt, Kurs und Prozentwert beim Scrub. Eine lesbare Liste bietet dieselben Zahlen für Screenreader. Ein einzelner Datenpunkt bleibt ein Punkt. Bei vielen Spielern bleibt die Liste scrollbar und die Auswahl hebt eine Linie hervor; Anzahl und Ladebudget werden vor dem Multiplayer-Release geprüft.

Absolute Ansicht zeigt dieselben Zeitpunkte und die tatsächlichen persönlichen Kurswerte. Der Hinweis „Absolute Kurse beeinflussen die Rangliste nicht“ steht direkt am Umschalter. Kein neuer Rank nach absolutem Preis. In beiden Ansichten stehen Profil und Name in der Liste, darunter Kurs, daneben relativer Fortschritt. Auf schmalen Screens umbrechen statt abschneiden.

Austritt öffnet eine Bestätigung mit aktuellem Kurs, −10%, resultierendem Kurs und dem Hinweis, dass Wiederbeitritt ausgeschlossen ist. Bei fehlender Verbindung kann kein Austritt bestätigt werden. Während einer Anfrage sind doppelte Aktionen gesperrt. Nach einem Timeout wird zuerst der Status geprüft, bevor eine Wiederholung gesendet wird.

![Entwurf für relativen Vergleich, absolute Ansicht und Ergebnis](visuals/02-wettbewerb.png)

## Abschluss

Bei Ablauf erscheint die finale Rangliste. Sie zeigt Community-Name, Zeitraum, finalen relativen Fortschritt, Rang, Profil und Name. Sieger sehen „Gewonnen“ und den getrennten persönlichen Bonus „+30%“. Auszahlung zeigt „Wird bestätigt“, „Angewendet“ oder „Erneut versuchen“. Ausgetretene Personen stehen unter den gewerteten Teilnehmern ohne Rang. Ohne zwei verbleibende Personen lautet der Status „Keine Wertung – zu wenige Teilnehmer“; ohne Teilnehmerdaten gibt es keinen erfundenen Sieger.

Der Community-Index wird vor dem Bonus eingefroren. Die Ergebnisansicht zeigt deshalb beispielsweise +25% Fortschritt und separat +30% Siegbonus. „Neue Community“ führt zum Einstieg, vorherige Ergebnisse bleiben im Verlauf erreichbar.

## Zustände und Zugänglichkeit

Laden ohne Beispielpreise; leerer Chart ohne erfundene Historie; Konto abgelaufen mit erneutem Anmelden; Offline mit letztem bestätigten Stand samt Zeitstempel; ausstehende Synchronisierung; gelöschtes Konto mit anonymisiertem Namen; Fehler beim Start/Join/Austritt; abgebrochene Lobby; Run-Ende; Gleichstand; Auszahlung und Ablauf während eines geöffneten Dialogs.

Layouts: 320, 390 und 430 px Phone; Tablet/Web als zentrierte Spalte. Feste Tabnavigation mit Safe Area, scrollender Inhalt darüber. Touchziele mindestens 48 px, dynamische Schrift und klarer Fokus. Code ist auswählbar und kopierbar. Native Profilbilder bleiben klein und werden zwischengespeichert. Keine zusätzlichen Dashboard-Kacheln oder dauernden Animationen.

Mockups sind Konzeptbilder, keine Screenshots einer implementierten Funktion. Vorrang bei Abweichungen haben die textlichen Regeln und die Startentscheidung in README.md.
