# Neupreise für das jetzige Setup

**Wunsch (Jakob, 2.1.2027):** „aber für alles hat er keinen preis. zb bei meinem jezigeb setup“, danach „ja mach das“.

**Ziel:** Neben jedem PC-Teil im jetzigen Setup steht, was es neu kostet, und oben die Summe. Ohne Zutun, jeden Tag aktuell.

## Was angezeigt wird
Der Reihe nach, das Erste zählt:
1. Teil aus dem Katalog: sein Preis
2. Genau dieses Teil gibt es bei Alternate: dessen Preis
3. Ein vergleichbares neues Teil bei Alternate: „Vergleichbar neu: ab 149 € (AMD Ryzen 5 5600)“, mit Link
4. Sonst nichts. Nichts wird geschätzt, hinter jedem Betrag steht ein Angebot, das man anklicken kann

Es ist immer ein Neupreis und heißt auch so. Den Gebrauchtwert trägt man weiter selbst ein.

## Was vergleichbar heißt
| Teil | Regel, von streng nach locker. Die erste mit einem Treffer gilt, dort das günstigste Teil |
|---|---|
| Prozessor | mindestens 95 % der Leistung im selben Sockel, sonst in irgendeinem, sonst gleicher Sockel und gleich viele Kerne |
| Grafikkarte | mindestens 95 % der Leistung (Full HD) |
| RAM | Art, Größe, Zahl der Riegel, sonst Art und Größe |
| SSD | Anschluss, Größe, mindestens dieselbe PCIe-Generation, sonst Anschluss und Größe |
| Festplatte | Größe |
| Mainboard | Chipsatz und Format, sonst Chipsatz, sonst Sockel, RAM-Art und Format, sonst Sockel und RAM-Art |
| Netzteil | mindestens so viel Watt, gleiche Bauform, mindestens dieselbe 80-PLUS-Stufe, sonst ohne die Stufe |
| Monitor | Größe auf 1 Zoll, Auflösung, mindestens so viel Hertz |

Gehäuse, Kühler, Maus, Tastatur, Headset, Mikrofon und Webcam bekommen nur einen Preis, wenn es genau dieses Modell gibt.

## Woher die Daten kommen
- `npm run markt` liest einmal am Tag die Übersichtsseiten von Alternate (24 Angebote je Seite, drei Sekunden Pause).
  `robots.txt` erlaubt das und wird bei jedem Lauf neu geprüft. Preisvergleichsseiten bleiben tabu
- Gespeichert wird nur, was der Planer braucht: je Merkmalsgruppe das günstigste lieferbare Neuteil und die genauen Treffer
- Generalüberholtes und B-Ware zählen nicht. Ein Preis unter 40 % des Mittelwerts seiner Gruppe gilt als Fehler im Shop
- Klappt eine Abteilung nicht, bleiben dort die Angebote vom letzten Mal stehen, mit ihrem Datum

## Aufbau
- `src/logik/vergleichspreis`: Merkmale eines Teils, Vergleichsregeln, Summe. Kein Abruf, keine Oberfläche
- `werkzeuge/markt`: Seiten holen, lesen, genaue Treffer suchen, `daten/markt.json` schreiben
- `src/markt.ts`: lädt die Datei erst, wenn jemand sein jetziges Setup ansieht

## Nicht dabei
Gebrauchtpreise schätzen, Preise für Teile aus der Suche im Plan, andere Shops.
