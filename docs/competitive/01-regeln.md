# Regeln und Berechnung

## Persönliche Abschluss-Rewards: jetzt implementiert

Easy erhöht den aktuellen persönlichen Kurs um 5%, Medium um 12%, Hard um 20%. Der Prozentsatz ist für Habits und Tasks identisch. Berechnung zum Ereigniszeitpunkt, nach dem bis dahin aufgelaufenen Zeitverlust:

```text
Gewinn = Kurs vor Abschluss × Schwierigkeit / 100
Neuer Kurs = Kurs vor Abschluss + Gewinn
```

Bei 200 ergibt Easy +10; bei 50 ergibt Easy +2,50. Zwei Easy-Abschlüsse bei 100 ergeben ohne Zeitverlust 110,25. Es gibt kein Tageslimit. Intern wird nicht auf Cent gerundet. Die bestehende Regel für das Run-Ende bei weniger als 0,005 bleibt bestehen; ein Abschluss belebt keinen beendeten Run wieder.

Regeln v3 gelten für neue Runs. Aktive ältere Runs werden beim Laden übernommen. Bereits gespeicherte Abschlüsse ohne `rewardUnit` behalten ihre festen Gewinne. Neue v3-Abschlüsse speichern `rewardUnit: 'percent'` und den gewählten Prozentsatz. Beendete ältere Runs behalten ihre Regeln. Undo berechnet alle nachfolgenden prozentualen Gewinne neu. Historische Abschlüsse verwenden den Kurs zum historischen Ereigniszeitpunkt; Änderungen der Schwierigkeit verändern keine gespeicherten Abschluss-Rewards. Nachträge in alten, beendeten Runs folgen deren ursprünglichen Regeln. Die Versionierung verhindert, dass ein Update frühere Kurse stillschweigend umschreibt.

## Gemeinsamer Vergleich: geplant

Beim serverseitigen Start wird für jede Person der persönliche Kurs `B` gespeichert. Der Wettbewerbswert `V(t)` folgt danach ausschließlich deren bestätigten Kursereignissen innerhalb dieser Runde, einschließlich Zeitverlust. Historische Änderungen vor dem Start verändern `B` oder das Wettbewerbsergebnis nicht. Alle beginnen bei Index 100 und Fortschritt 0%:

```text
Relativer Fortschritt P(t) = (V(t) / B − 1) × 100
Community-Kurs I(t) = 100 × V(t) / B = 100 + P(t)
```

Beispiel: Mira startet bei 200 und erreicht 250: +25%, Index 125. Jonas startet bei 800 und erreicht 880: +10%, Index 110. Mira führt. Absolute Kurse sind nur eine alternative Ansicht und haben keinen Einfluss auf Rang oder Bonus.

Im Standardchart zeigt die Y-Achse den Community-Index. 100 bedeutet Start, 125 bedeutet +25%. Die Spielerliste zeigt Name, Profilbild, Community-Kurs und prozentualen Fortschritt. Der Umschalter „Absolut“ zeigt persönliche Kurse mit `$`-Einheit. Rangfolge und Fortschrittsspalte bleiben relativ. Absolute Preise sind fiktiv und für die Wettbewerbswertung bedeutungslos.

Chart und Liste verwenden denselben Serverstand. Bei unterschiedlichen Startkursen bleibt die relative Berechnung identisch. Zeitverlust zählt auch offline. Der Server berechnet Ereignisreihenfolge und Zeit; die Geräteuhr entscheidet kein Ergebnis.

## Abschluss und Kursfolgen

Zum Zeitpunkt `endsAt = startsAt + durationDays × 24 Stunden` werden Ergebnisse serverseitig eingefroren. Es zählen Ereignisse ab Start einschließlich und vor Ende ausschließlich. Sommerzeit verändert die Rundendauer nicht. Gewinner werden anhand der ungerundeten relativen Werte vor dem Bonus ermittelt.

- Sieg: aktueller persönlicher Kurs × 1,30, einmalig. Bei 240 ergibt das 312.
- Vorzeitiger Austritt: aktueller persönlicher Kurs × 0,90, einmalig. Bei 240 ergibt das 216.
- Beendeter persönlicher Run: Bonus/Strafe werden mit Betrag 0 protokolliert; sie beleben keinen Run wieder. Es entsteht kein Guthaben für einen späteren Run.
- Bei einem neuen aktiven persönlichen Run wird die Kursfolge auf diesen angewendet; dessen Kurs beeinflusst den bereits auf 0 gesetzten Wettbewerbswert nicht.
- Mitgliedschaft und Kursfolge werden atomar gespeichert. Wiederholte Anfragen oder erneutes Öffnen zahlen nichts doppelt aus.
- Ergebnisse bleiben unverändert, wenn ein später angewendeter Bonus den persönlichen Kurs erhöht. Der Siegerbonus zählt nicht als Fortschritt dieser Runde oder einer nächsten Runde mit bereits gesetzter Startbasis.
- Nach Ablauf kann ein Austritt keinen Bonus mehr umgehen oder eine Strafe auslösen. Server entscheidet bei Rennen zwischen Start, Austritt und Ablauf.

Ausgetretene Personen bleiben mit „Ausgetreten“ und eingefrorenem Austrittswert sichtbar, erhalten aber keinen Rang oder Siegbonus. Die freie Community-Mitgliedschaft kann danach erneut genutzt werden. Parallel laufende Runden derselben Person bleiben ausgeschlossen.

## Vertrauen und Fairness

Eine lokale JSON-Datei oder ein Backup ist kein verlässlicher Beleg für Multiplayer-Fortschritt. Wettbewerbsereignisse müssen authentifiziert, eindeutig, serverseitig validiert und vor dem Rundenende bestätigt sein. Offline-Abschlüsse zählen lokal sofort, im Wettbewerb erst nach Bestätigung; nach Ende eintreffende Ereignisse verändern das Ergebnis nicht. Die Oberfläche zeigt ausstehende Synchronisierung.

Nachträgliches Abhaken bleibt lokal möglich. Im Wettbewerb darf es weder Zeit vor dem Beitritt noch einen bereits geschlossenen Zeitraum verändern. Der Server verwendet Empfangszeit und validierte Aktionsidentitäten. Bereits importierte oder zuvor abgeschlossene Tasks zählen nicht erneut. Undo erzeugt ein Gegenereignis und wiederholt die Berechnung, solange die Runde läuft.

Freie Erstellung vieler Tasks und frei gewählte Schwierigkeiten können den Fortschritt verzerren. Für Version 1 ist Competitive deshalb ein freiwilliger Vertrauensvergleich ohne Geldpreise. Technische Doppeltap-Sperren und Serverprüfung sind Pflicht. Eine objektive Messung real erledigter Aufgaben ist damit nicht behauptet. Ein strengeres Regelwerk mit eingefrorenem Aktionsplan wäre eine spätere, separat zu entscheidende Erweiterung.
