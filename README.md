# 2027-Tracker

Lokaler MVP-Kern der englischen „You vs. you“-Habit-App. Produktregeln und
Design bleiben in [docs/MVP.md](docs/MVP.md) und [docs/DESIGN.md](docs/DESIGN.md)
verbindlich. Implementierung, Testnachweise und offene Release-Schritte:
[docs/IMPLEMENTATION.md](docs/IMPLEMENTATION.md).

## Lokal testen

```powershell
npm.cmd ci
npm.cmd start
```

Browser: `npm.cmd run web -- --localhost --port 8081`.
Prüfen: `npm.cmd test`, `npm.cmd run lint`, `npm.cmd run typecheck`.
Native Development Builds sind in `eas.json` vorbereitet. Geräteabnahme sowie
Werbung und Store-Käufe sind noch kein freigegebener kommerzieller Release.

## Abhaengigkeiten und Sicherheitsmeldungen

Stand: 16.10.2026, Expo SDK 57. Nach der MVP-Implementierung meldet `npm audit`
noch 19 betroffene Pakete (3 moderate, 16 high). Diese entstehen aus drei
indirekten Abhaengigkeiten; die Meldungen sind weiterhin offen:

- `braces@3.0.3`: Stackueberlauf bei tief verschachtelten Glob-Mustern,
  ueber Metro eingebunden. Noch kein korrigiertes Release:
  https://github.com/advisories/GHSA-vfj7-8cjw-p6xm
- `node-forge@1.4.0`: Fehler bei RSA-Signaturpruefung, ueber die Expo CLI
  und deren Zertifikatswerkzeuge eingebunden. Noch kein korrigiertes Release:
  https://github.com/advisories/GHSA-86w9-cpqp-85rv
- `decode-uri-component@0.2.2`: CPU-Ueberlastung durch manipulierte URLs,
  ueber `query-string@7` im Expo Router eingebunden. Der Fix in 0.5.0 ist
  ein ES-Modul und kann nicht direkt die von `query-string@7` als
  CommonJS-Funktion geladene Version ersetzen. Ein passendes Router-Update
  innerhalb SDK 57 ist derzeit nicht verfuegbar:
  https://github.com/advisories/GHSA-vcc3-ghjq-m6fr

`npm audit fix --force` nicht verwenden: Der aktuelle Vorschlag enthaelt
ein Downgrade auf Expo 44 und einen Wechsel auf Router 58. Stattdessen
SDK-kompatible Updates mit `npx.cmd expo install --fix` pruefen und danach
`npm.cmd audit`, `npm.cmd run lint` und `npm.cmd run typecheck` ausfuehren.
Bis zu passenden Updates den Entwicklungsserver lokal betreiben
(`npm.cmd start -- --localhost`), wenn kein Handy im LAN verbunden werden
muss, und nur vertrauenswuerdige Projekte und Links testen. Diese Massnahmen
beheben die offenen Schwachstellen nicht.

Der gezielte `xcode`-Override auf `uuid@11.1.1` behebt dessen bekannte
Schwachstelle und behaelt die benoetigte CommonJS-API `uuid.v4()` bei.
Bei einem kuenftigen `xcode`-Update den Override erneut pruefen.

Die ESLint-9-Abkuendigungswarnung bleibt vorerst bestehen: Die von Expo 57
verwendeten `eslint-plugin-react` und `eslint-plugin-import` deklarieren
noch keine Unterstuetzung fuer ESLint 10. Die Warnung allein ist kein
Nachweis einer Sicherheitsluecke.

Das optionale Installationsskript von `unrs-resolver` ist mit
`allowScripts` ausdruecklich gesperrt. Die plattformspezifische native
Abhaengigkeit wird ueber die normalen optionalen Pakete installiert;
der skriptbasierte Download-Fallback bleibt deaktiviert. Bei fehlender
nativer Abhaengigkeit zuerst die Installation inklusive optionaler Pakete
pruefen, statt alle Installationsskripte pauschal freizugeben.
