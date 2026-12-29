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
2. Baukasten mit Kompatibilitätsprüfung
3. Mein Setup: Speichern, Status, Teilen
4. Restliche Zwecke, 100 Produkte, Vergleich, Upgrade-Planer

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
| **Basis, dann aufwerten (gewählt)** | begründbar, liefert Fehlbetrag, „günstiger/stärker“ und Upgrade-Planer | nicht immer das rechnerische Optimum |
| Alle Kombinationen | genauestes Ergebnis | schwer zu erklären, langsam bei 100 Produkten |

Ablauf: Antworten → Mindestanforderungen → billigstes kompatibles Setup → schrittweise die Aufwertung mit
dem meisten Nutzen pro Euro. CPU, Mainboard und RAM wechseln bei Bedarf gemeinsam. Ist die Basis zu teuer,
werden Fehlbetrag und mögliche Streichungen gezeigt.

## FPS
Grundlage sind veröffentlichte Messwerte mit Quelle, umgerechnet über einen Leistungsindex. Je unsicherer,
desto breiter der Bereich. Ohne Beleg keine Schätzung.

## Weitere Festlegungen
- Preis älter als 30 Tage: Hinweis. Das Preisdatum steht immer dabei
- Nur Neuware
- Spätere Preis-API läuft über eine geplante GitHub Action, der Schlüssel landet nie im Browser
- Adressen mit `#`, damit Neuladen und Teilen-Links auf GitHub Pages funktionieren
- Seite „Offenlegung“ mit Platzhalter für Name und Ort (rechtlich nicht geprüft)
