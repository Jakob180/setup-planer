# Teilesuche: Entwurf

**Anlass:** „Ich finde es schade, dass er die Teile nicht aus dem Internet suchen kann und man alles selber eintragen
muss.“ Der Katalog hat 30 geprüfte Produkte. Wer etwas anderes besitzt oder kaufen will, tippt bisher alles ab.

**Ziel:** Name eintippen, Teil antippen, fertig. Die technischen Daten kommen mit und werden geprüft wie beim Katalog.

## Wege, die zur Wahl standen
| Weg | Urteil |
|---|---|
| Live im Internet suchen | Braucht einen Server oder einen Schlüssel im Browser. Beides ist ausgeschlossen |
| Preisvergleiche oder Shops auslesen | Von den Betreibern verboten und gegen unsere eigene Regel |
| `docyx/pc-part-dataset` | Von PCPartPicker abgesaugt, scheidet aus demselben Grund aus |
| **BuildCores OpenDB** | Offene Datenbank, rund 45.000 passende Einträge, wird laufend gepflegt. **Gewählt** |

## Was daraus folgt
- **Lizenz CC BY-NC-SA 4.0.** Quelle nennen, Änderungen nennen, unsere umgewandelten Dateien unter dieselbe Lizenz
  stellen. Solange die Daten dabei sind, darf die Seite kein Geld verdienen: keine Werbung, keine Provisionen.
- **Keine Preise.** Bei einem gewählten Teil lässt sich der Preis direkt in der Liste eintragen. Ein Link öffnet die
  Suche bei Geizhals. Wir lesen dort nichts aus.
- **Fehler in den Daten.** Verglichen mit unseren 30 belegten Produkten stimmen Sockel, Maße, Watt und Speicher.
  M.2-Plätze, WLAN, Gehäusevolumen und Tastaturlayout stimmen oft nicht. Diese Felder bleiben leer und gelten wie
  überall als „nicht prüfbar“. Welche genau, steht in `docs/daten-pflegen.md`.

## Aufbau
1. `werkzeuge/opendb/` lädt einen festen Stand der Datenbank und schreibt `daten/opendb/<kategorie>.json`. Ein Befehl:
   `npm run teile`. Er läuft nur beim Aktualisieren, nicht bei jedem Build.
2. `src/logik/datenbank` macht daraus normale Produkte. `src/datenbank.ts` lädt eine Kategorie erst, wenn jemand dort
   sucht.
3. Das Auswahlfenster zeigt Katalog und Datenbank in **einer** Liste. Der Katalog steht vorn, weil er Preise hat.
4. Ein gewähltes Teil wird ganz ins Setup übernommen, wie ein selbst eingetragenes. Es bleibt also gleich, auch wenn die
   Datenbank sich ändert. In `quellen` steht, woher es kommt, die Liste zeigt es an.

## Nicht dabei
- Der Assistent schlägt weiter nur Teile aus dem Katalog vor. Ohne Preis kann er nicht rechnen.
- Festplatten, Notebook-RAM, Server-Teile und alles vor DDR3.
- Tische, Stühle und Licht. Die Datenbank hat welche, das kommt mit Phase 4.
