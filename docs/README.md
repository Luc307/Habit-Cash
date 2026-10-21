# PROOF — MVP handoff

**Current stock rules (21 October 2026):** [Daily automatic loss](auto-loss.md) supersedes the older reward and hourly-loss defaults below.

**Aktuell, 18. Oktober 2026:** Abschluss-Rewards sind prozentual: Easy +5%, Medium +12%, Hard +20% auf den aktuellen Kurs. Historische feste Gewinne bleiben erhalten. [Competitive-Konzept](competitive/README.md) enthält den deutschen Plan und zwei neue Mockup-Boards; der Modus selbst ist noch nicht implementiert. Die folgenden MVP-Defaults beschreiben den älteren Entwurfsstand.

Stand: 16. Oktober 2026. **Dieser Auftrag betrifft nur docs; die App ist noch zu implementieren.** PROOF ist ein Arbeitsname. Diese sechs Markdown-Dateien und die aktuellen Boards reichen für einen neuen Agenten ohne Gesprächshistorie.

## Lesen und arbeiten

1. Repository-AGENTS.md und Arbeitsbaum lesen; vorhandene Änderungen erhalten.
2. [MVP.md](MVP.md): Produkt, Kursregeln, Psychologie und Monetarisierung.
3. [DESIGN.md](DESIGN.md): verbindliche Gestaltung und sechs Referenzboards.
4. [BUILD.md](BUILD.md): Daten, Architektur und Implementierungsschritte.
5. [TESTING.md](TESTING.md): Abnahme einschließlich laufender Expo-App im Browser.
6. [SOURCES.md](SOURCES.md): Primärquellen; APIs vor Nutzung erneut prüfen.

**Letzte Designentscheidung:** Home skaliert Y automatisch um sichtbare Werte. Tracking/Share bietet Auto oder From zero sowie 7D/30D/90D. Keine manuellen Y-Grenzen. Überschriften kräftiger; $ und ganze Preiszahl gleich groß und dick.

![Verbindliche Hauptseiten](visuals/app-concept.png)

## Was feststeht

Englisch, Android/iOS, Kernzielgruppe 14–20 ohne künstliche obere Altersgrenze. Persönlicher Kurs fällt kontinuierlich; bei 0 endet der Run. Habits und Tasks erhöhen den Kurs. Dark Design, native Flamme, weiche Kurve, wenige einfache Animationen. Drei funktionale Seiten und Competitive als “Under construction”. Kostenlos mit Werbung, Einmalkauf entfernt Werbung, kein Abo.

**Implementierbare Arbeitsannahmen:** Start 100, −0,50/h, +6 je gültigem Abschluss, gemeinsames Maximum +24/Tag. Dollar ist fiktiv; Preisanker für Remove ads 9,99 USD. Erstes aktives Habit als Streak-Standard, Settings-Link unten in Habits. Diese Defaults sind ein Balance-/Produktentwurf und keine vom Nutzer bestätigten Zahlen oder wissenschaftlichen Ergebnisse. Zunächst damit entwickeln, versionieren und anschließend validieren; deswegen keine wiederholten Grundsatzfragen stellen.

## Auftrag zum Kopieren

> Implementiere den vollständigen MVP aus docs/README.md, MVP.md, DESIGN.md, BUILD.md und TESTING.md im bestehenden Expo-Repository. Beachte AGENTS.md und prüfe die installierte Expo-Version vor API-Arbeit. Nutze responsive React-Native-Komponenten und die festgelegten Boards als Designreferenz. Baue echte lokale Speicherung, deterministische Regeln und funktionierende Auswertungen. Teste die laufende Expo-App im Browser mit realen Interaktionen und mehreren Viewports; außerdem Lint und Typecheck. Native Funktionen in Development Builds prüfen. Arbeite bis zur definierten Abnahme und benenne externe Store-/Geräteblocker getrennt; dafür keinen bestandenen Test behaupten.

## Bestand

- visuals/: sechs aktuelle PNG-/SVG-Boards, ein Generator und dokumentierte native Emoji-Quelle. Generieren: `node docs/visuals/generate.cjs`; Sharp wird benötigt, Pfad im Generator. Keine Projektabhängigkeit nur für Dokumentgrafiken hinzufügen.
- [Gespeicherter Fallback R04](archive/fallback-r04.zip): unveränderte Historie mit SHA-256-Manifest; keine aktuellen Implementierungsanweisungen.
- Alte Revisionen, widersprüchliche Nachträge, doppelte Boards und Marketing-Langfassungen sind aus der aktiven Dokumentation entfernt.
- App-Code und Paketkonfiguration wurden in diesem Dokumentationsauftrag nicht verändert.
