# Daten pflegen

Regel Nummer eins: **Nichts erfinden.** Was die Quelle nicht nennt, bleibt `null`.

## Preis aktualisieren
1. Datei der Kategorie öffnen, zum Beispiel `daten/produkte/grafikkarte.json`
2. Die Seite unter `preis.url` im Browser öffnen und den Preis ablesen
3. `cent` (552,00 € sind `55200`), `datum` und `lieferbar` ändern
4. `npm run pruefen`, dann committen und pushen. GitHub veröffentlicht automatisch

Nach 30 Tagen zeigt die Seite beim Produkt einen Hinweis.

## Produkt hinzufügen
1. Einen vorhandenen Eintrag derselben Kategorie kopieren und die `id` ändern
2. Alle Werte von der Hersteller- oder Shopseite übernehmen, Unbelegtes auf `null`
3. In `quellen` steht zu jeder Seite, welche `felder` von dort stammen. Fehlt eine Quelle, schlägt der Test fehl
4. Neue Grafikkarte oder neuer Prozessor: Der `chip` muss auch in `daten/fps/grafikkarten.json` oder
   `prozessoren.json` stehen, sonst gibt es keine FPS. Prozessoren ohne Eintrag werden fürs Gaming nicht empfohlen.
   Alles mit Messdaten gehört auch in die Auswahlliste für eigene Teile, `src/logik/eigen/eckdaten.ts`. Ein Test
   vergleicht beide
5. Der Test „genau 30 Produkte“ in `tests/daten.test.ts` muss mitwachsen

Keine Preise von Preisvergleichsseiten. Der Test lehnt bekannte Adressen ab.

## Später: automatische Preise
Alle Preise laufen über die Schnittstelle `Preisquelle` in `src/logik/preise`. Eine offizielle Shop-API kommt als
zweite Umsetzung dazu. Weil die Seite keinen Server hat, soll eine geplante GitHub Action die Preise holen und die
JSON-Dateien aktualisieren. So landet kein Schlüssel im Browser.
