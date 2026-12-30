# Phase 5: Lebendige Oberfläche

**Ziel:** Die Seite reagiert auf das, was man tut. Die Aufbauzeichnung wird zur Bühne, auf der man jede Änderung
sofort sieht, statt still über der Liste zu liegen und beim Scrollen zu verschwinden.

**Wunsch des Nutzers (29.12.2026):** „mehr so eine aktive übersichts webseite“, „die webseite soll ned so statisch sein“.

**Spec:** `docs/superpowers/specs/2026-12-29-setup-planer-design.md`

## Grenzen, die überall gelten
- `src/logik` ohne React und Browser, Regeln statt KI, Test zuerst
- FPS auch auf der Bühne nur als Bereich
- Bewegt wird nur, wo jemand etwas tut. Nichts läuft von selbst länger als 5 Sekunden, `prefers-reduced-motion` schaltet alles ab
- Alles, was die Maus kann, geht auch ohne sie: Die Bühne bleibt ein Bild, dieselben Wege stehen in der Liste
- Handy (360 px) und PC gleichwertig, Hell und Dunkel, WCAG AA

## Entscheidungen
| Thema | Festlegung | Warum |
|---|---|---|
| Aufbau am PC | ab 75rem zwei Spalten: links Titel, Teile, Prüfungen, rechts die Bühne, die beim Scrollen stehen bleibt | man sieht immer, was eine Änderung bewirkt |
| Aufbau darunter | Bühne nach dem Titel über die volle Breite, Preis und Knöpfe am Handy weiter unten fest | dort ist kein Platz für zwei Spalten |
| Aussehen | Bühne ist immer dunkle Platine, auch im hellen Design | nur im Dunkeln sieht man, dass ein Bildschirm leuchtet |
| PC geht an | wenn kein unverzichtbares Teil fehlt und keine Prüfung, die den Betrieb betrifft, einen Fehler meldet. Sonst „Kein Signal“ | macht die Kompatibilität sichtbar, ohne etwas zu erfinden |
| Bild am Monitor | beim Spielen Spiel und geschätzter FPS-Bereich, sonst ein schlichtes Muster je Zweck | der Bereich ist das, was man wissen will |
| Störung | betroffene Teile rot und mit Rufzeichen | nicht nur Farbe |
| Zeigen | Maus oder Fokus auf Zeile oder Teil hebt beide hervor, die Bildzeile nennt Name und Preis | Liste und Zeichnung gehören zusammen |
| Vorschau | nur auf der Bühne, die Liste ändert sich erst beim Klicken oder Loslassen. Sie gilt nur für genau den Stand, zu dem sie gerechnet wurde | sonst weiß man nicht, was schon gilt |
| Budget | Balken und Regler sind eins: Füllung ist der Preis, Griff das Budget. Loslassen stellt neu zusammen, was nicht festgelegt ist | eine Zahl zum Anfassen statt eines Felds und eines Balkens |
| Auswahlfenster am PC | liegt links über der Liste, die Bühne rechts bleibt sichtbar | Vorschau beim Überfahren der Kandidaten |

## Worauf besonders zu achten ist
1. Vorschau bleibt hängen, nachdem etwas geändert, das Fenster geschlossen oder die Seite gewechselt wurde
2. Pfeiltasten am Regler füllen den Rückgängig-Verlauf mit Zwischenschritten
3. Zu kleines Budget: Es gibt kein passendes Setup, die Bühne muss das günstigste zeigen und sagen, wie viel fehlt
4. Unpassende Tasche oder zu schmaler Tisch dürfen den PC nicht „ausschalten“
5. Niedrige Fenster (Laptop mit 768 px): Die Bühne darf nicht unten abgeschnitten stehen bleiben

## Aufgaben
- [x] 1. `src/logik/betrieb`: `betrieb(setup, bewertung)` → was läuft, was fehlt, was stört, was am Bildschirm steht. `tests/betrieb.test.ts`
- [x] 2. `src/logik/empfehlung`: `fuerBudget(setup, budgetCent, welt)` → Setup für ein anderes Budget. `tests/budget.test.ts`
- [x] 3. `src/ui/zeiger.ts`: Merker für „worauf zeigt jemand“ und Vorschau, `tests/zeiger.test.ts`
- [x] 4. Zeichnung: an/aus, Störung, Hervorhebung, ganze Teile anklickbar
- [x] 5. Bühne, neuer Aufbau der Übersicht und des geteilten Setups
- [x] 6. Budget-Regler
- [x] 7. Vorschau im Auswahlfenster und bei den Beispielen
- [x] 8. Browserprüfungen (360 bis 1920 px, Hell/Dunkel, axe, ohne Bewegung), `docs/regeln.md`, veröffentlichen
