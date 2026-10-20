# Competitive – Konzept und Umsetzung

Stand: 18. Oktober 2026. Die App enthält jetzt den Competitive-Modus mit Konten und separatem Server. Einrichtung, Synchronisierung und Betriebsgrenzen stehen in [04-server.md](04-server.md). Die folgenden Dokumente beschreiben die ursprüngliche Spezifikation; Mockups zeigen weiterhin Beispieldaten.

## Ziel und Umfang

Menschen vergleichen ihre relative Kursentwicklung in einer zeitlich begrenzten Community. Ein hoher persönlicher Aktienkurs gibt keinen Rangvorteil. Internet und ein Konto sind für Competitive erforderlich; persönliche Habits und Tasks bleiben offline nutzbar.

Festgelegt sind: Erstellen mit Name und Dauer, Beitreten per Code, höchstens eine aktive Community je Konto, gemeinsamer Kurschart, Spielerliste, relative Rangfolge, positive und negative Kursfolgen sowie eine finale Rangliste. Der Ersteller erhält das sichtbare Tag `[creator]`. Es gibt keine Adminrolle, keine Kicks und keine nachträglichen Regeländerungen.

**Startentscheidung des Nutzers:** Der Ersteller entscheidet, wann die Runde beginnt. Mindestens zwei Mitglieder sind erforderlich. Nur diese Startaktion ist an den Ersteller gebunden. Nach dem Start haben alle dieselben Rechte.

## Arbeitsannahmen für die erste Umsetzung

Diese Defaults machen den Entwurf implementierbar; sie sind keine zusätzlichen bestätigten Produktvorgaben.

- Dauer: ganze Tage, zunächst 1–30. Name: 1–40 Zeichen nach dem Kürzen von Leerzeichen.
- Erstellen öffnet eine Lobby. Der Ersteller tritt automatisch bei. Die Dauer läuft erst nach dem bestätigten Start.
- Der Code funktioniert nur in der Lobby. Nach dem Start treten keine weiteren Mitglieder bei. Alle starten damit am selben Zeitpunkt.
- Eine Lobby-Mitgliedschaft belegt bereits den einzigen Community-Platz. Eine Person kann trotzdem frühere Ergebnisse ansehen.
- Lobby verlassen ist kostenlos. Eine laufende Runde vorzeitig verlassen kostet einmalig 10% des aktuellen persönlichen Kurses.
- Wer bis zum Ende teilnimmt und den höchsten relativen Fortschritt erzielt, bekommt einmalig +30% auf den dann aktuellen persönlichen Kurs. Andere Teilnehmer erhalten zunächst 0%; keine zusätzliche Verliererstrafe.
- Bei exakt gleichem ungerundetem Endwert teilen sich Personen den Rang. Alle auf Rang 1 erhalten +30%. Gerundete Anzeigen entscheiden keine Gleichstände.
- Mindestens zwei Teilnehmer müssen am Ende noch teilnehmen. Sonst gibt es keinen Siegerbonus. Eine Runde endet trotzdem regulär; vorzeitiges Verlassen behält seine Strafe.
- Austritt ist endgültig für diese Runde. Wiederbeitritt ist ausgeschlossen. Verlässt der Ersteller die Lobby, wird diese geschlossen und alle Plätze werden kostenlos freigegeben. Es wird kein neuer Admin bestimmt.
- Konten brauchen für den Start einen aktiven persönlichen Run mit positivem Kurs. Endet dieser während der Runde, bleibt der Wettbewerbswert für diese Person 0; ein neuer persönlicher Run setzt den Wettbewerb nicht zurück.

## Dokumente

1. [Regeln und Berechnung](01-regeln.md): relative Kurse, Rewards, Austritt und Grenzfälle.
2. [Screens und Zustände](02-screens.md): Nutzerwege, Layout und Mockups.
3. [Umsetzungsplan](03-umsetzung.md): Daten, Server, kleine Arbeitspakete und Abnahme.

Die bestehende Gestaltung aus [DESIGN.md](../DESIGN.md) gilt weiter: Navy `#10264B`, Fläche `#17345D`, weißer Text, Mint `#80FFE8`, kräftige Sans-Typografie und vier permanente Tabs. Die Mockups ergänzen diese Gestaltung. Deutsche Beschriftungen erklären den Entwurf; die bestehende App-Sprache bleibt Englisch.
