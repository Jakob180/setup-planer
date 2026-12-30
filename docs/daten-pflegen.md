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
   Alles mit Messdaten gehört auch in die Auswahlliste für eigene Teile, `src/logik/eigen/eckdaten.ts`, Grafikkarten
   außerdem in `werkzeuge/opendb/uebersetze.ts`. Prozessoren erkennt die Teilesuche am Namen. Danach `npm run teile`.
   Umgerechnete Prozessoren brauchen ihren Testwert in `daten/fps/prozessor-tests.json`, siehe `fps-schaetzung.md`
5. Jede Kategorie soll mehrere Preisklassen abdecken, und zu jeder Speichergröße im Assistenten braucht es eine
   Festplatte. Beides prüft `tests/daten.test.ts`

Keine Preise von Preisvergleichsseiten. Der Test lehnt bekannte Adressen ab.

## Große Teileliste aktualisieren
`daten/opendb/` nie von Hand ändern, der nächste Lauf überschreibt es.

1. Auf https://github.com/buildcores/buildcores-open-db die Kennung des neuesten Commits kopieren (40 Zeichen)
2. `VERSION` und `ABGERUFEN` in `werkzeuge/opendb/hole.ts` ändern, dieselben Werte bei `OPENDB` in
   `src/logik/datenbank/index.ts` und in `daten/opendb/LIZENZ.md`
3. `npm run teile` lädt rund 17 MB und schreibt alle Dateien neu
4. `npm run pruefen`. Ein Test merkt, wenn die Angaben nicht zusammenpassen oder ein Teil dem Schema widerspricht

### Was wir aus der Datenbank nicht übernehmen
Verglichen mit unseren geprüften Produkten stimmen Sockel, Maße, Watt und Speicher fast immer. Der Rest nicht, und eine
falsche Angabe ist schlimmer als keine. Deshalb bleibt leer:

| Teil | Leer, weil unzuverlässig oder nicht vorhanden |
|---|---|
| Prozessor | Grafikeinheit außer bei eindeutigen Fällen, Kühler dabei außer bei Tray-Ware |
| Kühler | Kühlleistung. Bei Wasserkühlern auch die Höhe |
| Mainboard | M.2-Plätze, Bildausgänge. WLAN steht nur da, wenn es im Namen vorkommt |
| Grafikkarte | Netzteil-Empfehlung. Anschlüsse nur ab drei Stück, Verbrauch nicht bei mehr als 35 % Abstand zum mittleren Wert desselben Chips |
| SSD | Lesetempo |
| Gehäuse | Volumen, Platz für das Netzteil, Einbauplätze für Festplatten |
| Monitor | Höhenverstellung |
| Tastatur | Layout |
| Laptop | alles außer Bildschirmgröße und macOS, beides aus dem Namen. Chromebooks fehlen ganz |
| Lautsprecher | Anschlüsse und Watt. Mal ist die Dauer-, mal die Spitzenleistung gemeint |
| Stuhl | Traglast. Dort steht oft für alle Größen derselbe Wert |
| Festplatte | Eignung für Dauerbetrieb außer bei NAS-Reihen. Nur 3,5 Zoll mit SATA |
| Zubehör | Es gibt nur Mauspads |

Unmögliche Maße, `0` und „None“ gelten als unbekannt. Widersprechen sich zwei Einträge mit demselben Namen, bleibt das Feld
leer. Ganz draußen bleiben externe und Notebook-Festplatten, Notebook- und Server-RAM, Server-Windows und alles vor DDR3. Die Regeln stehen in
`werkzeuge/opendb/uebersetze.ts`, die Beispiele dazu in `tests/opendb.test.ts`.

## Später: automatische Preise
Alle Preise laufen über die Schnittstelle `Preisquelle` in `src/logik/preise`. Eine offizielle Shop-API kommt als
zweite Umsetzung dazu. Weil die Seite keinen Server hat, soll eine geplante GitHub Action die Preise holen und die
JSON-Dateien aktualisieren. So landet kein Schlüssel im Browser.
