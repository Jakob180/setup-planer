# Aussehen: Zimmer am Abend

**Wunsch des Nutzers (30.12.2026):** „Anderes Design uund farbe wäre cooler“. Er hat drei Entwürfe auf der echten Seite
ausprobiert und sich für „Zimmer am Abend“ entschieden.

## Entwürfe
| Entwurf | Idee | Ergebnis |
|---|---|---|
| Bausatz | Himmelblau und Gelb wie eine Bauanleitung, dicke Umrisse | nicht gewählt |
| **Zimmer am Abend** | Pflaume an der Wand, Holz am Tisch, Lampenlicht, der Bildschirm leuchtet | **gewählt** |
| Tastenkappen | Grau, Kobaltblau und Orange, Knöpfe zum Eindrücken | nicht gewählt |

## Festlegungen
| Thema | Festlegung | Warum |
|---|---|---|
| Hell | blasses Flieder, Schrift in dunkler Pflaume, Knöpfe und Links in Beere | gehört zum Zimmer, ohne grell zu sein |
| Dunkel | dunkle Pflaume, Knöpfe und Links in Lampengelb | dasselbe Zimmer bei Nacht |
| Bühne | in beiden Schemata abends | nur im Dunkeln sieht man, dass ein Bildschirm leuchtet |
| Zeichnung | gefüllte Flächen statt Umrisse, jedes Teil hat seine Farbe. Was fehlt, ist nur umrissen | man erkennt Teile schneller |
| Nummern | überall Lampengelb, in der Liste und im Bild | dieselbe Nummer soll gleich aussehen |
| Licht vom Bildschirm | blasse Flächen übereinander, kein Weichzeichner. Nur bei Bildschirmen, die da sind und ein Bild haben | schwache Geräte, und Leuchten heißt „läuft“ |
| Schriften | Gabarito für Überschriften und Zahlen, Figtree für Text, beide mit der Seite ausgeliefert (OFL) | rund und freundlich, keine Anfrage an fremde Server |
| Preis und Unterschied | stehen nebeneinander. Die Schriftgröße richtet sich nach der Breite der Bühne | bricht der Unterschied um, rutscht der Regler beim Ziehen unter der Maus weg |
| Kein Gamer-Look | keine Neonränder, keine Farbverläufe auf Knöpfen, nichts blinkt | Vorgabe aus der ersten Beschreibung |

Farben stehen in `src/ui/stil.css`. `tests/farben.test.ts` rechnet nach, dass Text in beiden Schemata mindestens 4,5 zu 1
und Ränder von Feldern mindestens 3 zu 1 Kontrast haben.
