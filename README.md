# Setup-Planer

Plant ein Schreibtisch-Setup passend zu Budget und Zweck: PC, Monitor, Tastatur, Maus, Headset und Windows, mit
Preisen in Euro für Österreich.

**Ausprobieren:** https://jakob180.github.io/setup-planer/

Stand: Phase 2 von 4.

- **Mein Plan:** jedes Teil selbst wählen, tauschen oder eintragen. Preis, Kompatibilität und FPS rechnen sofort mit
- **Jetziges Setup:** eintragen, was du hast, und sehen, ob es passt, was es kann und was es wert ist
- **Assistent:** ein paar Fragen beantworten, dann füllt er den Plan passend zum Budget (Gaming und Office)

Der Katalog hat erst 30 Produkte, alles andere lässt sich selbst eintragen. Mehrere Setups, Status, Teilen und weitere
Zwecke folgen.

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

Jeder Push auf `main` wird geprüft und danach veröffentlicht.

## Aufbau
```
daten/            Produkte und FPS-Messwerte als JSON, jede Angabe mit Quelle
src/logik/        Regeln, Prüfungen, Empfehlung. Kennt weder React noch Browser
src/speicher/     localStorage
src/ui/           Oberfläche
tests/            Tests für Logik und Daten
docs/             Regelwerk, FPS-Schätzung, Daten pflegen
```

- [Regelwerk der Empfehlung](docs/regeln.md)
- [So entstehen die FPS-Schätzungen](docs/fps-schaetzung.md)
- [Daten pflegen](docs/daten-pflegen.md)

Kein Server, kein Login, keine Cookies, keine bezahlten Links. Preise sind Momentaufnahmen.
