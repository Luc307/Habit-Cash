# MVP — Produkt und Regeln

## Produkt und Scope

Englische Habit-App für Android/iOS: Handlungen bewegen eine fiktive persönliche Aktie, Zeit senkt ihren Wert. **You vs. you.** Kühl und direkt. Kein Geldwert, keine Anlage und kein Urteil über Persönlichkeit. Kernfunktionen offline, kein Pflichtkonto, Daten auf diesem Gerät.

Enthalten: Einführung/Run-Start, Home, Habits und einmalige Tasks, Kategorien, Tracking samt Details/History, Chart-Export/Teilen, lokale Datenverwaltung, Werbung und werbefreier Einmalkauf.
Der ursprüngliche MVP wird durch den optionalen Competitive-Modus mit Konto, Communities und Offline-Warteschlange erweitert; siehe competitive/04-server.md. Nicht enthalten: Freunde, allgemeiner Cloud-Sync privater Habits/Tasks, KI-Coach, XP/Level/Avatare, Abos, Light Mode, permanente Animationen. Lokale Erinnerungen erst später; nichts für den Kernablauf voraussetzen.

Erster Ablauf: eigene machbare Handlung → Tage → Regeln → bewusst “Start run”. Ein bis drei Habits empfehlen, kein Mindestpaket erzwingen. Vor Start sichtbar: “A fictional habit index. No monetary value.” plus Start, Verlust auch offline/im Schlaf, Gewinne, Tageslimit und Nullpunkt. Ohne ausdrücklichen Start kein Verlust. Erste Einrichtung gilt heute; später neue Habits ab morgen. Einführung überspringbar; Home führt dann zu Regeln/Start.

## Kursregeln v1 — zunächst diese Defaults implementieren

| Parameter | Wert |
|---|---:|
| Start | 100 |
| Linearer Verlust | 0,50 je realer Stunde |
| Gültiger Habit- oder Task-Abschluss | +6 |
| Gemeinsamer Gewinn pro Kalendertag, über alle Runs | maximal +24 |
| Run-Ende ohne Abschlüsse | nach 200 Stunden |

Das sind versionierte Balanceannahmen, kein validiertes Optimum. Keine rückwirkende Änderung alter Runs.

1. UTC-Differenzen einschließlich Stundenbruchteilen; kein Hintergrunddienst nötig. Vor jedem Abschluss erst Verlust bis zum Ereignis berechnen.
2. Erreicht der Run davor oder genau dann 0, endet er am berechneten Zeitpunkt. Spätere Abschlüsse beleben ihn nicht.
3. Sonst bis +6 gemäß verbleibendem Tagesbudget. Abschluss und Gewinn atomar speichern. Doppeltap erzeugt keine zweite Gutschrift.
4. Bei ausgeschöpftem Budget vor Abschluss: “Daily stock gain reached. This will still be tracked.” Danach Tracking ohne falsches +6.
5. Bei 0: “Run ended.”, “Review run”, “Start new run”. Neustart kostenlos, bewusst, getrennt mit 100; Historie bleibt. Keine Werbung/Kaufaufforderung dort.
6. Ohne aktiven Run weiter Handlungen speichern, ohne spätere rückwirkende Gutschrift. Neustart macht erledigte Handlungen nicht erneut belohnbar.
7. Intern nicht pro Tick runden. Zwei Dezimalstellen; positiver Rest unter 0,01 als “< $0.01”, erst tatsächliche 0 als “$0.00”.

**Zeitstandard:** Planung und Budget verwenden die IANA-Zeitzone des ersten Starts. Während eines aktiven Runs bleibt sie fest; Reisen ändern laufende Tage nicht. Bei Neustart am selben Tag bisherigen Tagesplan/Budgetanker weiterführen; neue Zone frühestens nach dessen realem Ende, ohne überlappende neue Budgets. Frühere Pläne behalten Zone/Datum/UTC-Grenzen. Sommerzeit erzeugt 23-/25-Stunden-Tage, Verlust bleibt realzeitbasiert. Rückwärtsstellen schenkt keine Zeit: letzten beobachteten Zeitpunkt als Untergrenze verwenden. Offline ist Gerätezeit nicht manipulationssicher; keine Wettbewerbsintegrität versprechen.

## Habits, Tasks, Kategorien

| Bereich | Regel |
|---|---|
| Habit | Titel, Kategorie, mindestens ein Wochentag; Abschluss nur für geplante Termine, maximal einmal je ID/Datum. Freie Tage neutral. Vorläufig höchstens zehn aktive Habits |
| Task | Einmalige Handlung, Kategorie, optional Fälligkeitsdatum; insgesamt ein gültiger Abschluss. Heute erstellen/abschließen erlaubt; vor Fälligkeit in Bibliothek erledigbar |
| Home | Heute geplante offene Habits sowie heute fällige/überfällige Tasks. Überfällige zuerst, übrige stabil nach Erstellungszeit. Undatierte Tasks bleiben in Bibliothek |
| Bibliothek | Bearbeiten, Abschließen, Archivieren; Tasks/Habits unabhängig filtern, mindestens ein Typ aktiv. Genau eine Kategorie oder All zusätzlich |
| Kategorien | Mind, Body, Craft, Life vorgegeben, frei erweiterbar. Jede genau einer Radarachse zuordnen |
| Änderungen | Planung/Kategorie-/Achsenzuordnung ab morgen; erster Setup-Plan sofort. Titel sofort änderbar. Vergangene Plan-Snapshots bleiben |
| Archivieren | Nach Bestätigung aus künftigen Plänen entfernen; heutigen Plan und historische Abschlüsse erhalten |
| Undo | Heutige und vergangene Abschlüsse setzbar und rücknehmbar, auch ohne aktiven Run. Zukünftige Tage nur lesbar. Nachträge am Tagesende mit damaligem Preis buchen. Betroffene Folge chronologisch neu berechnen; beendete Runs bleiben beendet. |

Undo kann bislang unbelohnten späteren Abschlüssen Budget geben oder einen früheren Nullpunkt aufdecken; Wirkung vor Bestätigung erklären. Umbenennen, Archivieren/Wiederherstellen und Run-Neustart setzen Identitäten/Budget nicht zurück. Titel trimmen, 1–80 Zeichen, keine still abgeschnittenen Eingaben.

## Tracking

- **Streak:** ausgewähltes Habit, standardmäßig erstes aktives. Erfüllte aufeinanderfolgende geplante Termine zählen; freie Tage neutral. Heute offen bricht erst nach Tagesende. Überblick nur Zahl + natives 🔥; zugänglicher Name und Tap öffnen Habit-Auswahl/Details. Ohne Habit 0 mit Einstieg.
- **Attributes:** Mind, Body, Focus, Craft, Life, fest 28 Kalendertage bis heute. Erfüllte/geplante Habit-Gelegenheiten je Achse summieren; keine Mittelung von Prozenten. Zukünftige Tage ausschließen, heutige geplante Termine zählen. Keine Gelegenheiten = “No data”, kein erfundener Nullwert. Historische Kategoriezuordnung verwenden. Details nennen Zähler/Nenner und alternative lesbare Liste. Tasks geben Kursgewinn, keinen Radarbonus.
- **Completion:** pro Habit letzte 13 abgeschlossene Montag–Sonntag-Wochen. Erledigt/verpasst/nicht geplant/noch nicht existent unterscheiden; Quote nur geplante Gelegenheiten. Datum/Status per Detail und zugänglicher Liste. Aktuelle unvollständige Woche über History erreichbar. Neue Daten ergeben ehrliche leere Zellen.
- **History:** Datum, Planung, Abschlüsse, Zeitpunkte, Gewinne, Zeitverlust, Rücknahmen und getrennte Runs; dieselben Zähler wie auf allen anderen Seiten.
- **Share:** aktueller oder bewusst gewählter vergangener Run; 7D/30D/90D und Auto/From zero. Vorschau/Export identische Daten, Datumsspanne und Skala, “Fictional stock”. Keine Habit-Titel/private Daten im Bild. Teilen nur durch ausdrücklichen Tap.

Testfixture: Start 12. Januar 2027 00:00 UTC; Abschlüsse je Tag 3/2/3/1/3/3/2, letzter Stand 18. Januar 18:00. 100 + 17×6 − 162×0,5 = **121**. Tagesstützpunkte 100/106/106/112/106/112/118/121. Echte passende Ereigniszeitpunkte für Tests anlegen. Radar/Heatmap brauchen eigene konsistente Planung; Zahlen der Boards nicht als Produktionsdaten übernehmen.

## Psychologische Anforderungen

Ableitung aus [Selbstbestimmungstheorie](https://selfdeterminationtheory.org/the-theory/); die konkrete Verlustmechanik ist nicht validiert.

- Autonomie: eigene Handlungen/Tage, freiwilliger bewusster Start. Keine automatische tägliche Erhöhung der Arbeitslast.
- Kompetenz: kleine konkrete Handlungen (“Read 5 pages”), erklärbare Formel, sichtbarer Gewinn nach gespeichertem Abschluss. Radar zeigt Planerfüllung, keine Charaktereigenschaft.
- Selbstvergleich: eigener Verlauf; keine erfundenen Rangplätze. Offene Handlungen wichtiger als permanentes Kursprüfen.
- Kontrolle nach Verlust: klare Bilanz, Daten erhalten, kostenlos neu beginnen. Keine bezahlte Rettung, Nachtalarme, Schlafverzicht-Anreize oder persönliche Abwertung.
- Ton: knapp, ernst (“Make it count.”, “Run ended.”). Keine Beschämung, Geschlechterabwertung oder “You are worthless”. Gestaltung trägt die Motivation.
- Ehrlichkeit: Selbstauskunft, keine behauptete Leistungsverifikation oder Gesundheitswirkung.

Vor breiter Veröffentlichung 5–8 moderierte Verständnistests, dann kleiner freiwilliger Pilot. Nächste Handlung finden, Formel/Limit/Nullpunkt erklären, Reaktion auf Run-Ende beobachten; freiwillig nach unnötigem Kontrollieren, Druck und Schlaf fragen. Bei Minderjährigen passende Rekrutierung/Einwilligung organisieren. Interne Verständnisschwelle 80 %, keine wissenschaftliche Behauptung. Erfolg = erledigte geplante Tage und freiwillige Wiederkehr; App-Öffnungen allein sind kein Nutzen. Wiederholte belastende Rückmeldungen verlangen eine transparente Balanceprüfung.

## Monetarisierung und Daten

Kostenlos mit Werbung; **ein nicht verbrauchbarer Einmalkauf entfernt nur Werbung**. Alle Tracking-Funktionen gleich. Kein Abo, keine Punkte/Revives für Geld oder Werbekonsum.

Werbung ausschließlich nach vollständiger Habits-Liste oder History: maximal eine beschriftete Fläche pro Screen, zwei ausgelieferte Impressionen/Tag. Kein Auto-Refresh. Home, Radar, Check-in, Share, Run-Ende werbefrei. Ohne zulässigen Zustand, Netz oder Fill entfällt die Fläche; Kernfunktionen nutzbar.

Remove ads zeigt tatsächlichen lokalen Store-Preis, “One-time purchase. No subscription.”, Restore purchases und Not now. 9,99 USD ist nur Preisanker. Ohne Konto keine automatische Übertragung zwischen Apple/Google versprechen.

Vor Anbieterinitialisierung Alters-/Einwilligungsbehandlung und Kaufstatus klären; Zielgruppe enthält Jugendliche. Aktuelle Anbieter-/Länderanforderungen prüfen, siehe SOURCES.md; nicht personalisierte Werbung ist keine pauschale Freistellung. Keine Habit-Titel/Leistungsdaten an Werbung oder Analytics. Unbekannter/ausstehender Kaufstatus löst keine vorschnelle Werbung aus.

Settings unten in Habits: Regeln, On this device, Remove ads/Restore, Datenschutz, versionierter Export/Import und vollständiges lokales Löschen nach Bestätigung. Import validieren/vorschauen, Sicherung anbieten, atomar ersetzen. Kaufrechte/Einwilligungen nicht aus frei editierbaren Importdaten übernehmen. Keine Cloud-Zusage.

## Wirtschaftlicher Test

Kurze englische Motivationsclips mit echten App-Abläufen organisch testen; keine erfundene Transformation/Umsatzgarantie. Installation → erster echter Abschluss → weitere erledigte Tage → Kauf/Ad-Erlös je Kohorte messen. Keine Content-Plattform im MVP bauen.

Einmalkäufe sind kein wiederkehrender Monatsumsatz. Gewinn aus tatsächlichen Store-Auszahlungen und Ads minus Akquisition/Betrieb/Support berechnen. Kaufquote, Erstattungen, Impressionen/aktivem Tag und D7/D14 nur mit ausgereiften Kohorten beurteilen. Keine bezahlte Skalierung nur aufgrund hoher Video-Views.
