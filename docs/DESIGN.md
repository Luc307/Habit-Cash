# Design — verbindlicher dunkler MVP

Diese Fassung ersetzt frühere Revisionen. Boards sind statische Dokumentation mit fiktiven Daten. **Keine Neugestaltung während der Implementierung.** Responsivität, Zugänglichkeit und echte Zustände ausarbeiten.

## Visuelle Sprache

Kühl, groß, ruhig, prägnant: Sans-Typografie, negative Fläche, mintfarbene weiche Kurve, scharfe Kacheln. Eine blaue Grundfläche überall. Keine neuen Farbfamilien, dekorativen Gradients, Dashboard-Zusätze, Profilicons oder Textwände.

| Token | Vorgabe |
|---|---|
| Background | #10264B, einschließlich Navigation |
| Surface | #17345D |
| Text | #FFFFFF, auch sekundär; Hierarchie durch Größe/Gewicht |
| Divider / grid | #3B5274 / #293F63 |
| Highlight | #80FFE8, Kurve und aktive Marker |
| Shadow / empty cell | #050B16 / #243A5D |
| Familie | bestehende Arial/Helvetica-artige Sans; geeignete Plattform-Fallbacks prüfen, keine neue Display-Schrift |
| Überschriften | stärkster real verfügbarer Schnitt, Ziel 900; $ und ganze Zahl exakt gleich groß/dick |
| Karten | kaum Rundung; gegenüberliegende Ecken ca. 7 px angeschnitten |

Orientierung bei 390 px: Rand 28, Inhalt 334; großzügiger Kopf, Textbaseline ca. 145, Linie ca. 185. Preis ca. 98, Habits 72, Tracking 58; reale Schriftmetrik prüfen. Dollar nicht hochgestellt/verkleinert. Dezimalstellen dürfen kleiner sein, mit echtem Abstand. Vertikal scrollen statt quetschen.

## Home

Preis → Linie → glatter Chart mit beschrifteten X/Y-Achsen → Linie → “Today.” → einzelne scharfe Aufgabenkacheln.

Y automatisch um sichtbare Werte skalieren, Schwankungen lesbar; **keine erzwungene Nullbasis und kein Umschalter auf Home**. X maximal letzte sieben Tage desselben Runs. Kein Your stock, PROOF-Label, +21%-Badge, Profil, Regelbanner, Werbung oder weitere Kennzahl.

Kachel: Checkbox links, Titel, eine relevante Metazeile zu Kategorie/Typ/Überfälligkeit. Kein wiederholtes +6. Speichern vor bestätigtem Gewinn; Retry bei Fehler. Undo erreichbar; erledigte Einträge danach im Verlauf, kurzer bestätigter Zustand erlaubt.

Tagesstützpunkte plus aktueller Wert, glatte monotone kubische Verbindung ohne zusätzliche Extrema. Kein künstlicher Punkt (0|0), keine Vorgeschichte. Einzelner Punkt bleibt Punkt. Scrub wählt echte Stützpunkte, gibt Wert/Zeit zugänglich wieder und kehrt beim Loslassen zum aktuellen Wert zurück. History zeigt exakte Ereignisse.

## Habits

Habits → Linie → Create → **deutlicher Abstand** → Tasks/Habits-Filter → Kategorien → Liste. Referenz: Create endet bei 270, Typfilter beginnen bei 322. Filter gehören sichtbar zusammen.

Typfilter unabhängig, mindestens einer aktiv. Eine Kategorie oder All; Zustand beim Tabwechsel behalten. Kategorien bei Platzmangel horizontal scrollen. Bibliothekskacheln mit Chevron rechts öffnen Details. Create öffnet tatsächlichen Task-/Habit-Editor. Settings als ruhiger Textlink nach der Liste, kein Accounticon oben.

## Tracking

Eine vertikale Spalte, volle Breite je Abschnitt, subtile Trennlinien:

1. Tracking.
2. Nur große Streak-Zahl + **echtes natives 🔥**, schwarzer weicher Schatten hinter Emoji. Kein eigenes Feuer-Piktogramm. Native Farben sind ausdrücklich erlaubt. Zugänglicher Name/Details erklären das gewählte Habit.
3. Attributes, 28D, großes Radar mit fünf Achsen/Werten und lesbarer Alternative.
4. Completion, Habit-Matrizen samt Quote und zugänglichen Datumsdetails; History über Detailaktion.
5. Share mit Kursvorschau, 7D/30D/90D, **Auto / From zero**, kleiner regelbasierter Info “Stock falls $0.50 per hour.” und Preview & share.

Auto verwendet sichtbare Daten mit mäßigem Rand. From zero setzt Y-Minimum 0, obere Grenze automatisch. X=0 heißt Fensterbeginn; Linie startet beim echten Kurs, nicht bei Wert 0. Keine manuellen Y-Grenzen. Alle Daten einschließen; kein Beschneiden zum Schönrechnen. Auswahl behalten, Export übernimmt sie; Home bleibt unabhängig automatisch.

Passend gerundete Y-Ticks, konstante Serie mit ausreichend Raum. Auf schmalen Screens weniger Ticks statt Überlappung. Skala beim Scrub stabil. Verschiedene Runs nie durch einen Kurssprung verbinden. Bei jüngerem Run nur vorhandenen Zeitraum zeigen.

## Navigation und Zustände

Vier permanente Tabs: Home, Habits, Tracking, Competitive. Weiße Labels, Mint-Markierung für aktiv. Safe Area und freien Abstand über fixer unterer Navigation beachten. Competitive: Under construction mit funktionierender Rückkehr. Editor, History, Settings, Run-Bilanz, Share als echte Unteransichten mit Zurück.

Leere Daten, Laden, Save-Fehler/Retry, fehlende Daten, erledigter Tag, Offline-Zustand, Run-Ende bewusst gestalten. Keine Zufallsdaten gegen Leere, kein erfundener Ladepreis, kein Gewinn nach Save-Fehler. Store im Browser: “Available in the iOS or Android app”, kein vorgetäuschter Kauf.

## Responsive, zugänglich, performant

320/390/430 px Phone, 768 px Tablet, 1280 px Browser. Große Flächen: einspaltig zentriert, maximale Inhaltsbreite ca. 560–640 px. Boards sind keine dreispaltige App. Kleine Breiten: Abstände sinnvoll reduzieren, Text umbrechen, Chart/Radarlabels platzieren. Große Preise dynamisch verkleinern; $ bleibt gleich groß/dick wie die Zahl, niemals abschneiden.

Dynamische Schrift, Screenreader und Browser-Tastatur prüfen. Diagramme als lesbare Listen erschließbar. Touchziele mindestens 44 pt iOS / 48 dp Android, auch wenn sichtbare Checkbox kleiner. Filterzustand nicht nur durch Farbe. Kleine Kalenderzellen über nutzbare Detail-/Listenansicht zugänglich.

Nur ca. 120–180 ms Opacity/Check-Feedback, einfache Übergänge. Keine Dauerschleifen, Chart-Waves, Partikel, federnde Zahlen oder animierten Verluste. Reduce Motion beachten. Keine neue Animationsbibliothek nur dafür.

## Sechs aktuelle Referenzen

### Startsequenz und Feedback (17.10.2026)

Die ausdrücklich gewünschte Startsequenz ist eine Ausnahme von den obigen Bewegungs- und Farbregeln: einmal pro App-Sitzung etwa 4,4 Sekunden reine schwarze/weiße Linienanimation. Nach gut einer halben Sekunde Schwarz fliegt eine dicke weiße Linie von links ins Bild. Sie schießt zunächst weit nach rechts und stürzt dann steil ab; die Flugphase dauert 1520 ms: 800 ms leicht absinkender Vorlauf mit doppelter horizontaler Distanz, danach die bisherigen 720 ms Flugbewegung. Pro Sitzung leicht zufällige Kurven und ungleichmäßige Temposchübe ersetzen den perfekten Bogen. Gemeinsame Tangenten verbinden alle Kurven weich ohne eckige Knicke. Die Spitze bewegt sich weiterhin nur nach rechts/unten und trifft mit 65 Grad auf. Die Kamera lässt die Spitze vorauseilen und folgt bis zur Bodenlinie. Die gezeichnete Spur bleibt bestehen. Der Text erscheint 420 ms nach dem Aufprall (vorher 920 ms). Kräftiger kurzer Kamerastoß, asymmetrische Partikel, Schwarzschnitt, kräftiges „Save Yourself.“, Ausblenden in die normale blaue App. Keine Verläufe oder grauen Flächen; Transparenz nur beim abschließenden Fade. Kein Skip-Button. Reduce Motion zeigt nur eine kurze Titelblende. Rückkehr aus dem Hintergrund und Navigation spielen die Sequenz nicht erneut ab.

Buttons und Tabs geben Haptik ohne Klicksound. Intro, gespeicherte Abschlüsse und Speicherfehler behalten ihre Sounds und Haptik. Der Intro-Aufprall verwendet Fehler-Haptik (iOS Error / Android Reject), einen tiefen Aufprallsound und einen auf die schnellere Flugphase abgestimmten Fall-Sound. Sounds und Haptik können in Settings getrennt deaktiviert werden; Einstellungen bleiben lokal gespeichert und werden im Backup erhalten. Audio bleibt im Vordergrund und respektiert den Stummschalter, soweit vom Betriebssystem unterstützt. Die Sounds sind selbst erzeugte PCM-Dateien; `node scripts/generate-sounds.cjs` reproduziert sie.

| Board | Zweck |
|---|---|
| [app-concept.png](visuals/app-concept.png) | Hauptseiten und Typografie |
| [tracking-scroll.png](visuals/tracking-scroll.png) | gesamter Tracking-Scrollinhalt; kein einzelner Geräteviewport |
| [share-design.png](visuals/share-design.png) | Auto/From zero und Export |
| [states.png](visuals/states.png) | Create, Competitive, History |
| [interaction-states.png](visuals/interaction-states.png) | Scrub, leer, erledigt |
| [edge-states.png](visuals/edge-states.png) | Save-Fehler, Laden, Run-Ende |

SVGs und generate.cjs liegen daneben. native-fire.svg bildet das Windows-Systememoji nur für Dokumentation ab; **kein auszulieferndes App-Asset**. iOS/Android rendern Unicode in nativer Emoji-Schrift. [Herkunft/Reproduktion](visuals/native-fire.PROVENANCE.md).
