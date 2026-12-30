# So entstehen die FPS-Schätzungen

Die Seite zeigt immer einen Bereich, nie eine genaue Zahl. Code: `src/logik/fps`, Daten: `daten/fps`.

## Grundidee
Die langsamste Stelle bestimmt die FPS: **das Kleinste aus Grafikkarte, Prozessor und Spiellimit.**

1. **Grafikkarte**
   - Messung mit genau dieser Karte, Auflösung und Grafikstufe: ±10 Prozent
   - Messung mit einer anderen Karte: umgerechnet über den Leistungsindex, ±20 Prozent. Ist die Karte mehr als
     doppelt oder weniger als halb so schnell, ±30 Prozent. Nie über den Messwert einer stärkeren Karte hinaus
   - nur Messungen mit anderen Einstellungen: ein grober Rahmen aus einer schwereren und einer leichteren
     Einstellung, auf der Seite gestreift gezeichnet
2. **Prozessor:** gemessener Höchstwert mit sehr schneller Karte, ±10 Prozent. Fehlt er, wird umgerechnet, ±20 Prozent:
   - am liebsten von einem verwandten Prozessor aus demselben Test (`vergleich` in `prozessoren.json`)
   - sonst vom Ryzen 7 9800X3D, aber nie über den Messwert eines stärkeren Prozessors hinaus
   - gibt es für ein Spiel gar keinen Höchstwert, wird der untere Rand mit dem Index des Prozessors gesenkt
   - ist der Prozessor unbekannt, nennt die Seite nur, was die Grafikkarte höchstens schafft
3. **Spiellimit:** GTA V endet in der Enhanced-Fassung bei rund 160 FPS, in der alten bei rund 188. Gerechnet
   wird mit 160

Gerundet wird auf 5er-Schritte nach außen. Ohne passende Messung gibt es keine Zahl, sondern den Grund.

## Quellen
- Messwerte: TechSpot und Notebookcheck, jede mit Link in `daten/fps/messungen.json` und auf der Seite
- Leistungsindex Karten: Tom's Hardware, GPU Hierarchy
- Leistungsindex Prozessoren: TechSpot, Test des Ryzen 7 9800X3D, für 13 Prozessoren
- 60 weitere Prozessoren: umgerechnet aus Tests von ComputerBase und Tom's Hardware, siehe unten
- Selbst abgeleitet und so gekennzeichnet: RTX 3050 6 GB und die 60 umgerechneten Prozessoren

Die Indexwerte der 48 Grafikkarten und der 13 von TechSpot gemessenen Prozessoren übernehmen wir unverändert. Die RX 7600 XT fehlt, weil ihr Wert für
Full HD in der Quelle nicht zu ihren übrigen passt. Karten mit dem Zusatz LHR zählen wie die ohne, er bremst nur das
Schürfen von Kryptowährung. Intel-Prozessoren mit KF zählen wie die mit K, ihnen fehlt nur die Grafikeinheit.

## Prozessoren, die TechSpot nicht gemessen hat
Zahlen aus zwei Tests darf man nicht mischen: Spiele, Einstellungen und Grafikkarte sind andere. Das Verhältnis zweier
Prozessoren **im selben Test** ist dagegen brauchbar. Deshalb hat jeder Prozessor einen Verwandten:

> Index = Index des Verwandten × (eigener Wert ÷ Wert des Verwandten, beide aus demselben Test)

Beispiel: Den Ryzen 5 5600X rechnen wir vom Ryzen 7 5800X um, den wieder vom Ryzen 7 5800X3D, und den hat TechSpot gemessen.
Für Counter-Strike 2 gibt es bei ComputerBase eigene Messwerte, dort wird genauso umgerechnet. Die Werte aus den Tests stehen
in `daten/fps/prozessor-tests.json`, und `tests/prozessoren.test.ts` rechnet jeden Eintrag nach.

- Der **Ryzen 5 5600** stand früher bei 62,9. Der Wert kam aus einem Test, in dem oft die Grafikkarte bremste. Jetzt sind es 52,6
- Der **Ryzen 7 9850X3D** fehlt: Er ist schneller als unser Bezugspunkt, der 9800X3D
- Zusätze zählen als eigenes Modell (T, KS, GT und so weiter). Ohne eigenen Testwert gibt es dafür keine Schätzung

## Warum es für Laptops keine Schätzung gibt
Dieselbe Grafikkarte ist im Laptop je nach Kühlung und erlaubtem Strom sehr unterschiedlich schnell, und die Messwerte oben
stammen alle aus PCs. Eine Zahl wäre geraten, deshalb steht dort nur, warum sie fehlt.

## Was unsicher bleibt
- **Minecraft:** keine Schätzung, uns fehlt eine belastbare Messung
- **Valorant und Fortnite:** meist nur ein grober Rahmen
- ±10, ±20 und ±30 Prozent sind unsere Einschätzung, nicht statistisch ermittelt
- Treiber, Spielversion, Karte im Spiel, Upscaling und Raytracing verschieben die Werte. Gerechnet wird ohne
  Upscaling und ohne Raytracing
