# Setup-Planer: Entwurf (freigegeben am 29.12.2026)

## Wofür
Eine Webseite, mit der man ein komplettes Schreibtisch-Setup plant und verwaltet. Einsteiger beantworten
Fragen und bekommen ein fertiges Setup, Fortgeschrittene tauschen Teile. Beide arbeiten am selben Setup.
Sprache Deutsch, Preise in Euro für Österreich.

## Rahmen
- React, TypeScript, Vite, GitHub Pages mit base-Pfad `/setup-planer/`, öffentliches Repo
- Kein Backend, kein Login, keine bezahlten Dienste, keine Affiliate-Links
- Speichern in localStorage, später Export und Import als JSON
- Entwicklung unter Windows: alle Befehle laufen ohne Bash, Node ab 22.12
- Handy und PC gleichwertig, Hell- und Dunkelmodus, kein Gamer-Look
- Empfehlungen entstehen aus Regeln, nicht durch KI. Logik ohne React und ohne Browser-Zugriff
- Nichts erfinden: Preise, Daten und Messwerte haben eine Quelle. Unbelegtes ist `null` und wird markiert
- Kein Scraping von Preisvergleichsseiten. Preise stammen von einzelnen Produktseiten österreichischer
  Shops, jeweils mit Link und Datum

## Phasen
1. Datenmodell, 30 Produkte, Assistent für Gaming und Office, Ergebnisseite, Veröffentlichung
2. Übersicht als Startseite, Baukasten mit Kompatibilitätsprüfung, jetziges Setup mit Wert
3. Mein Setup: mehrere Setups, Status, Teilen
4. Restliche Zwecke, 100 Produkte, Vergleich, Upgrade-Planer
5. Lebendige Oberfläche: Bühne mit Vorschau, Budget-Regler

Alle fünf sind gebaut. Das Genaue zu den Phasen 4 und 5 steht in `docs/superpowers/plans/`.

**Neuer Wunsch (29.12.2026):** „Man soll sein aktuelles Setup eintragen können mit PC-Specs, dass man sieht,
was das wert wäre.“ In Phase 2 gebaut. Für Gebrauchtpreise gibt es keine belegbare freie Quelle, deshalb trägt man
den Wert selbst ein und bekommt Suchlinks zum Nachschauen.

**Neue Wünsche (29.12.2026):** eine weniger statische Oberfläche, das ist Phase 5. Aktuelle Preise über das
offizielle Partnerprogramm von Geizhals (automatisches Auslesen verbieten die AGB) kommen später.

**Neuer Wunsch (30.12.2026):** anderes Design, andere Farben. Steht in `2026-12-30-zimmer-am-abend-design.md`.

Nach jeder Phase: Tests laufen lassen, erklären, wie man es ausprobiert, und stoppen.

## Umfang Phase 1
- 30 Produkte: CPU, Kühler, Mainboard, RAM, Grafikkarte, SSD, Netzteil, Gehäuse, Monitor, Tastatur, Maus,
  Headset, Windows. Laptop, Tisch, Stuhl, Licht, Netzwerk, Tasche und Kabel folgen in Phase 4
- Spiele: CS2, Valorant, Fortnite, Minecraft, GTA V, Cyberpunk 2077
- Der Assistent fragt bei vorhandenen Teilen Eckdaten ab (z. B. RAM-Typ), sonst ist nichts prüfbar
- Kompatibilitätsregeln entstehen als Logik schon hier, ihre volle Oberfläche in Phase 2

## Ansätze für die Empfehlung
| Ansatz | Für | Gegen |
|---|---|---|
| Feste Budgetanteile | einfach | scheitert an den RAM-Preisen Ende 2026 |
| Basis, dann aufwerten (geplant) | begründbar, liefert Fehlbetrag, „günstiger/stärker“ und Upgrade-Planer | bleibt in Sackgassen hängen |
| **Alle Kombinationen (gebaut)** | genauestes Ergebnis | langsam, wenn man es naiv macht |

**Änderung beim Bauen (29.12.2026):** Schrittweises Aufwerten kommt nicht von einer Plattform zur anderen,
wenn CPU, Mainboard und RAM nur zusammen Sinn ergeben. Deshalb durchsucht die Empfehlung alle Kombinationen,
aufgeteilt in Kern (CPU, Mainboard, RAM, Grafikkarte), Hülle (Kühler, Gehäuse, Netzteil) und Zubehör. Mit 30
Produkten dauert das unter 0,1 Sekunden. „Günstiger“ und „Stärker“ gehen weiterhin schrittweise vor.

Ablauf: Antworten → Mindestanforderungen → beste Kombination im Budget. Geht sich keine aus, zeigt die Seite
das günstigste Setup, den Fehlbetrag und mögliche Streichungen. Einzelheiten in `docs/regeln.md`.

## FPS
Grundlage sind veröffentlichte Messwerte mit Quelle, umgerechnet über einen Leistungsindex. Je unsicherer,
desto breiter der Bereich. Ohne Beleg keine Schätzung.

## Weitere Festlegungen
- Preis älter als 30 Tage: Hinweis. Das Preisdatum steht immer dabei
- Nur Neuware
- Spätere Preis-API läuft über eine geplante GitHub Action, der Schlüssel landet nie im Browser
- Adressen mit `#`, damit Neuladen und Teilen-Links auf GitHub Pages funktionieren
- Seite „Offenlegung“ mit Name und Wohnort, ohne Straße (§ 25 Abs. 5 Mediengesetz, nicht von einem Anwalt geprüft)
