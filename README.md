# Setup-Planer

Plant ein ganzes Setup passend zu Budget und Zweck: PC oder Laptop, Monitor, Peripherie, Audio, Tisch, Stuhl, Licht,
Netzwerk, NAS, Tasche, Kabel und Zubehör, mit Preisen in Euro für Österreich.

**Ausprobieren:** https://jakob180.github.io/setup-planer/

Stand: Alle fünf geplanten Phasen sind fertig.

- **Startseite:** zeigt mit echten Beispielen zum Ausprobieren, was der Planer kann. Wer noch nichts geplant hat,
  landet zuerst dort, alle anderen gleich bei ihrem Plan
- **Plan:** jedes Teil selbst wählen oder tauschen. Preis, Kompatibilität und FPS rechnen sofort mit
- **Bühne:** die Zeichnung deines Setups zeigt jede Änderung schon vor dem Klick, mit Preis und geschätzten FPS. Passt etwas
  nicht zusammen, meldet der Bildschirm „Kein Signal“. Am Budget kann man ziehen
- **Kauf verfolgen:** je Teil „Will ich“, „Bestellt“, „Gekauft“ oder „Habe ich“, dazu bezahlter Betrag, Händler, Kaufdatum,
  Garantie und Notiz. Der Plan zeigt, was bezahlt ist und was noch kommt
- **Setups:** beliebig viele anlegen, kopieren und umbenennen, alles als Datei sichern und wieder laden
- **Teilen:** ein Link, in dem das ganze Setup steckt, ohne Budget, Kaufdaten und Notizen
- **Jetziges Setup:** eintragen, was du hast, und sehen, ob es passt, was es kann und was es heute neu kostet
- **Upgrade finden:** welches neue Teil dem jetzigen Setup am meisten fürs Geld bringt, samt allem, was dafür mit muss
- **Vergleichen:** bis zu vier Setups nebeneinander, mit Preis, FPS und allen Unterschieden
- **Teilesuche:** rund 42.000 Teile mit technischen Daten, durchsuchbar nach Name
- **Assistent:** ein paar Fragen beantworten, dann füllt er den Plan passend zum Budget. Er kennt Gaming, Office, Schule
  und Uni, Programmieren, Video und Foto, Streaming sowie Server und NAS

146 Produkte haben wir selbst geprüft, mit Quelle und einem Preis, der sich täglich aktualisiert. Nur aus ihnen wählt der Assistent. Alle anderen stammen aus
der freien Datenbank [BuildCores OpenDB](https://github.com/buildcores/buildcores-open-db) und haben keinen Preis, den
trägt man selbst ein.

## Auf dem eigenen Rechner
Braucht [Node.js](https://nodejs.org) ab 22.12. Die Befehle gehen unter Windows, macOS und Linux gleich.

```
git clone https://github.com/Jakob180/setup-planer.git
cd setup-planer
npm ci
npm run dev
```

| Befehl | Wofür |
|---|---|
| `npm run dev` | Entwickeln, öffnet unter http://localhost:5173/setup-planer/ |
| `npm run dev:netz` | dasselbe, auch vom Handy im selben Netz erreichbar |
| `npm test` | alle Tests |
| `npm run pruefen` | Lint, Tests, Typen und Build, wie auf GitHub |
| `npm run teile` | die große Teileliste neu holen, siehe [Daten pflegen](docs/daten-pflegen.md) |

Jeder Push auf `main` wird geprüft und danach veröffentlicht.

## Aufbau
```
daten/            Produkte und FPS-Messwerte als JSON, jede Angabe mit Quelle
daten/opendb/     große Teileliste aus BuildCores OpenDB, eigene Lizenz
werkzeuge/        holt und übersetzt diese Teileliste
src/logik/        Regeln, Prüfungen, Empfehlung. Kennt weder React noch Browser
src/speicher/     localStorage
src/teilen.ts     packt ein Setup in einen Link
src/ui/           Oberfläche
tests/            Tests für Logik und Daten
docs/             Regelwerk, FPS-Schätzung, Daten pflegen
```

- [Regelwerk der Empfehlung](docs/regeln.md)
- [So entstehen die FPS-Schätzungen](docs/fps-schaetzung.md)
- [Daten pflegen](docs/daten-pflegen.md)

Kein Server, kein Login, keine Cookies, keine bezahlten Links. Preise sind Momentaufnahmen.

## Lizenz der Teileliste
Data from BuildCores OpenDB (https://github.com/buildcores/buildcores-open-db), licensed under
[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). Die Dateien in `daten/opendb/` sind eine bearbeitete
Fassung unter derselben Lizenz, Einzelheiten in [LIZENZ.md](daten/opendb/LIZENZ.md). Solange sie dabei sind, darf die Seite
kein Geld verdienen.
