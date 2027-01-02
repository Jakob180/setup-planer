# Daten pflegen

Regel Nummer eins: **Nichts erfinden.** Was die Quelle nicht nennt, bleibt `null`.

## Preise
Die Preise der Katalogprodukte holt GitHub jeden Tag selbst (`.github/workflows/preise.yml`) und veröffentlicht die Seite
danach neu. Sie stehen in `daten/preise.json`. Diese Datei nie von Hand ändern, der nächste Lauf überschreibt sie.

- **Wie:** `werkzeuge/preise` ruft jede Adresse unter `preis.url` einmal auf, mit drei Sekunden Pause, und liest die Angaben,
  die der Shop dort für Suchmaschinen hinterlegt (schema.org). Was `robots.txt` sperrt, wird nicht abgerufen
- **Sprünge:** Ändert sich ein Preis um mehr als das 1,4-Fache, gilt er erst, wenn er am nächsten Tag noch so dasteht. Bis
  dahin zeigt die Seite den alten mit einem Hinweis
- **Produkt weg oder ausverkauft:** Der alte Preis bleibt mit seinem Datum stehen, das Teil gilt als nicht lieferbar, und der
  Assistent schlägt es nicht mehr vor
- **Shop sperrt uns:** Bei 403 oder 429 ist für diesen Tag Schluss. Klappen bei einem Shop mehr als 30 Prozent nicht, bleibt
  dort alles beim Alten, und der Lauf wird rot. GitHub schickt dann eine E-Mail
- **Sofort holen:** auf GitHub unter Actions „Preise holen“ starten, oder `npm run preise`
- **Abschalten:** auf GitHub unter Actions „Preise holen“ deaktivieren

Der Preis in `daten/produkte/` ist nur der Startwert. Ist sein `datum` jünger als das in `preise.json`, gewinnt er. Die Tests
rechnen immer mit ihm, damit sie nicht jeden Tag anders ausgehen. Älter als 30 Tage gibt es auf der Seite einen Hinweis.

## Neupreise für alle anderen Teile
Gleich danach liest `npm run markt` die Übersichtsseiten von Alternate und schreibt `daten/markt.json`. Daraus kommen die
Neupreise im jetzigen Setup. Auch diese Datei nie von Hand ändern.

- **Wie:** 24 Angebote je Seite, drei Sekunden Pause, zusammen rund 350 Seiten. `robots.txt` wird bei jedem Lauf geprüft,
  bei 403 oder 429 ist Schluss
- **Was gespeichert wird:** je Merkmalsgruppe (zum Beispiel „DDR4, 16 GB, 2 Riegel“) das günstigste lieferbare Neuteil, dazu
  die Teile aus der großen Teileliste, die es dort genau so gibt. Generalüberholtes zählt nicht
- **Genaue Treffer** findet `werkzeuge/markt/genau.ts` nur über den Namen. Beide Namen müssen dasselbe Modell nennen,
  Farbe und Eckdaten dürfen sich nicht widersprechen. Lieber kein Treffer als ein falscher
- **Abteilung antwortet nicht oder liefert plötzlich weniger als halb so viel:** Dort gilt der alte Stand mit seinem Datum
  weiter, und der Lauf wird rot
- **Neue Art aufnehmen:** Zeile in `ABTEILUNGEN` (`werkzeuge/markt/deute.ts`), Merkmale dort und in
  `src/logik/vergleichspreis`, Regel in `REGELN`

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

## Später: Preise aus mehreren Shops
Alle Preise laufen über `src/logik/preise`. Eine offizielle Schnittstelle, zum Beispiel von Geizhals, würde ebenfalls
`daten/preise.json` schreiben. Der Schlüssel dafür gehört in die Secrets auf GitHub und nie in den Browser.
