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

Vier permanente Tabs: Home, Habits, Tracking, Competitive. Weiße Labels, Mint-Markierung für aktiv. Safe Area und freien Abstand über fixer unterer Navigation beachten. Competitive: englischer Kontozugang, Lobby, relativer/absoluter Chart, Spielerliste und Ergebnisse gemäß docs/competitive. Bestehende Farben, Typografie und Navigation bleiben erhalten. Editor, History, Settings, Run-Bilanz, Share als echte Unteransichten mit Zurück.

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


### Account access (20.10.2026)

The requested top-right account icon supersedes the earlier no-profile-icon rule. Keep the existing blue, white and mint design. The account screen covers registration and sign-in with a unique account name and password, sync status and explicit conflict choices. Other main-screen content remains unchanged.

### Account profile refinement (20.10.2026)

Keep the account name at the left and the profile picture at the right edge of the same row. Directly below, place the ownership sentence at the left and the last-sync status at the right. Remove the devices explanation and manual sync button. Anchor Sign out and Delete account as the final, equally tall, side-by-side bordered buttons at the bottom; the user's requested restrained red treatment is an explicit exception to the existing palette, with deletion visibly stronger than sign-out. Preserve the rest of the blue, white and mint system.

### Account and Competitive refinement (20.10.2026)

Use the chosen profile photo in the top-right account button. Add a small pencil beside the name for inline unique-name editing. Background synchronization must preserve active fields and avoid loading flashes or disabled controls. Keep the Competitive landing page to Create community and Join with code, followed by concise rules explaining duration, percentage growth, the winner bonus and leaving penalty. Put setup, the current community, rounds and results on the separate Community screen reached through those actions.

### Shared subpage headers and community creation (20.10.2026)

All subpages use a 40-point title, allowing wrapping, with Back aligned at the top right and the shared mint-accented divider below. This supersedes the compact editor header and title sizes that depended on text length. The account navigation photo doubles from 32 to 64 points; the account page photo stays at 64 points. Leave enough room above main-page titles for the larger button.

Create a community contains only Name, Duration (days), and Create community, plus actionable errors when needed. Back replaces Cancel. Remove the manual run connection, account name, refresh controls and confirmed-time copy from creation. Creating or joining initializes the account's competitive run automatically when needed, preserving existing competitive progress. The Competitive description ends with “One community at a time.”

### Larger subpage titles and joining (21.10.2026)

Increase the shared subpage title from 40 to 48 points, keeping wrapping, top-right Back and the divider. The join form is titled “Join community” and initially shows only Community code and Preview community. Show validation errors when needed and the community details with Join community only after a successful preview. Remove Cancel and all surrounding status, setup and explanatory content from this form.

### Competitive with a community (21.10.2026)

Creating or joining returns directly to Competitive. Membership replaces the two entry buttons and introductory rules with the actual community. The lobby shows its name, duration, invite code/share action, players, Start round for the creator and Leave community. The active round shows remaining time, a relative comparison chart and leaderboard. Remove persistent sync commentary, personal stock, account links, setup paragraphs, repeated explanations and chart mode switches. Show chart details only while scrubbing or selecting a player. Keep leave penalties in the confirmation, errors only when present, and past rounds collapsed behind one action. Other devices restore the same community through existing account synchronization.

### Lobby arrangement (21.10.2026)

Remove Past rounds entirely. Center the quoted community name at 34 points. Below it, align “7-day round · Lobby phase” to the left, followed by a subtle rule. Players uses 30.6 points, 10% smaller than the community name. Each row places the name with “(you)” on the left, “[creator]” in the center when applicable, and the account photo on the right. Use a default account symbol when no photo is set.

Place the code below the player list. Copy code writes the code and shows “Copied” immediately to its left for 2.5 seconds only on success. Keep the button fixed in place. Below it, creators receive equal-width Start round and Leave community buttons; the invitation hint lives inside the disabled Start button. Other members receive a full-width Leave community button. Leave uses the same restrained red border, fill and text as Sign out. Its confirmation remains intact.

The next refinement moves “[creator]” inline after the name and “(you)” when applicable, freeing the middle column. Increase the quoted name from 34 to 37.4 points and the phase line from 13 to 14.3 points. Per the explicit request, Leave community now submits immediately without a confirmation; server penalties and creator-lobby closure rules still apply.

The self marker now replaces the current user's roster photo at the right edge: show bold “(you)” there, with no duplicate beside the name. Other players keep their photos. “[creator]” remains inline beside the name and explicitly uses regular weight, overriding the surrounding bold name.

Player names increase from 16 to 18 points. Keep ranks, “[creator]”, “(you)”, percentages and all other type at their existing sizes. Use a 12-point horizontal gap between the name and creator tag, allowing the tag to wrap on narrow screens.
