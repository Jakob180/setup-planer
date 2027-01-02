import { fpsTabellen } from '../fps-daten'
import { PREISSTAND, katalog } from '../katalog'
import { OPENDB } from '../logik/datenbank'
import { AUFLOESUNG_NAMEN, KATEGORIEN, KATEGORIE_NAMEN, euro, zahl } from '../logik/modell'
import { FELD_NAMEN, datum, titelVon } from './format'

const seite = (url: string) => new URL(url).hostname.replace('www.', '')

export function Quellen() {
  const spiel = (id: string) => fpsTabellen.spiele.find((s) => s.id === id)?.name ?? id
  const karte = (chip: string) => fpsTabellen.karten.find((k) => k.chip === chip)?.name ?? chip
  return (
    <div className="quellen">
      <h1 tabIndex={-1}>Daten und Quellen</h1>
      <p>Teile kommen aus zwei Quellen: aus unserem kleinen Katalog, den wir selbst geprüft haben, und aus einer großen freien Datenbank.</p>

      <h2>Unser Katalog</h2>
      <p>
        {katalog.length} Produkte, aus denen auch der Assistent auswählt. Die technischen Daten haben wir von der Produktseite im jeweiligen Shop abgelesen. Was dort nicht stand, bleibt leer und gilt bei der Prüfung als „nicht prüfbar“.
      </p>
      <p>
        Die Preise holt ein Programm einmal am Tag von denselben Seiten, zuletzt am {datum(PREISSTAND)}. Es ist der Preis in diesem einen Shop, anderswo kann es billiger sein. Springt ein Preis stark, übernehmen wir ihn erst, wenn er am nächsten Tag noch gilt.
      </p>
      {KATEGORIEN.map((k) => (
        <details key={k}>
          <summary>{KATEGORIE_NAMEN[k]} ({katalog.filter((p) => p.kategorie === k).length})</summary>
          <ul className="produkte">
            {katalog.filter((p) => p.kategorie === k).map((p) => {
              const leer = Object.entries({ ...p.daten, farbe: p.farbe, rgb: p.rgb }).filter(([, wert]) => wert === null).map(([feld]) => FELD_NAMEN[feld] ?? feld)
              return (
                <li key={p.id}>
                  <strong>{titelVon(p)}</strong>
                  <span>{p.preis ? <>{euro(p.preis.cent)} am {datum(p.preis.datum)} bei <a href={p.preis.url ?? undefined} target="_blank" rel="noreferrer">{p.preis.haendler}</a></> : 'Kein belegter Preis'}</span>
                  {leer.length > 0 && <span className="leise">Nicht angegeben: {leer.join(', ')}</span>}
                </li>
              )
            })}
          </ul>
        </details>
      ))}

      <h2>Die große Teileliste</h2>
      <p>
        Rund {zahl(OPENDB.rundTeile)} weitere Teile in der Suche stammen aus <a href={OPENDB.url} target="_blank" rel="noreferrer">{OPENDB.name}</a>, Stand {datum(OPENDB.abgerufen)}. Diese Angaben haben wir nicht einzeln geprüft, und Preise sind keine dabei. Im Plan trägst du den Preis selbst ein.
      </p>
      <p>
        Bei deinem jetzigen Setup zeigen wir, was die Teile heute neu kosten. Dafür liest ein Programm einmal am Tag die Übersichtsseiten von <a href="https://www.alternate.at" target="_blank" rel="noreferrer">Alternate</a>. Gibt es dort genau dein Teil, steht sein Preis da. Sonst suchen wir das günstigste vergleichbare: bei Prozessor und Grafikkarte nach Leistung, bei Arbeitsspeicher und SSD nach Art und Größe, beim Mainboard nach Chipsatz oder Sockel, beim Netzteil nach Watt, beim Monitor nach Größe, Auflösung und Hertz. Bei Gehäuse, Kühler, Maus, Tastatur und Headset zählt nur genau dasselbe Modell.
      </p>
      <p>
        Die Daten stehen unter der Lizenz <a href={OPENDB.lizenz} target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>. Wir haben sie bearbeitet: ausgewählt, auf Deutsch umbenannt, doppelte Einträge zusammengelegt und Angaben weggelassen, die oft nicht stimmen. <a href="https://github.com/Jakob180/setup-planer/tree/main/daten/opendb" target="_blank" rel="noreferrer">Unsere Fassung</a> steht unter derselben Lizenz. {OPENDB.name} unterstützt oder prüft diese Seite nicht.
      </p>

      <h2>So schätzen wir die FPS</h2>
      <p>Die langsamste Stelle bestimmt, wie flüssig ein Spiel läuft. Deshalb rechnen wir drei Grenzen aus und nehmen die kleinste:</p>
      <ol>
        <li>Was schafft die Grafikkarte? Gibt es eine Messung mit genau dieser Karte und Einstellung, gilt sie mit 10 Prozent Spielraum. Sonst rechnen wir von einer ähnlichen Karte um, mit 20 bis 30 Prozent Spielraum.</li>
        <li>Was schafft der Prozessor? Gibt es einen gemessenen Höchstwert, gilt er mit 10 Prozent Spielraum. Sonst rechnen wir von einem verwandten Prozessor aus demselben Test um, mit 20 Prozent Spielraum. Kennen wir den Prozessor nicht, sagen wir nur, was die Grafikkarte höchstens schafft.</li>
        <li>Begrenzt das Spiel selbst? GTA V läuft in der neuen Fassung (Enhanced) nie über rund 160 FPS, in der alten nie über rund 188. Wir rechnen mit dem kleineren Wert.</li>
      </ol>
      <p>Gibt es nur Messungen mit anderen Einstellungen, zeigen wir einen breiten Rahmen. Ohne Messung gibt es keine Zahl. Treiber, Spielversion und Spielszene können das Ergebnis trotzdem deutlich verschieben.</p>

      <details>
        <summary>Alle {fpsTabellen.messungen.length} Messwerte</summary>
        <div className="tabelle" tabIndex={0} role="region" aria-label="Tabelle der Messwerte">
          <table>
            <thead><tr><th>Spiel</th><th>Auflösung</th><th>Einstellung</th><th>Grafikkarte</th><th>FPS</th><th>Quelle</th></tr></thead>
            <tbody>
              {fpsTabellen.messungen.map((m) => (
                <tr key={`${m.spiel}${m.aufloesung}${m.grafik}${m.chip}${m.fps}`}>
                  <td>{spiel(m.spiel)}</td><td>{AUFLOESUNG_NAMEN[m.aufloesung]}</td><td>{m.einstellung}</td><td>{karte(m.chip)}</td>
                  <td title={m.hinweis ?? undefined}>{m.art === 'mindestens' && 'mind. '}{m.fps}</td><td><a href={m.quelle} target="_blank" rel="noreferrer">{seite(m.quelle)}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      <details>
        <summary>Leistungsvergleich der Karten und Prozessoren</summary>
        <p>
          Karten: <a href={fpsTabellen.indexQuellen!.karten} target="_blank" rel="noreferrer">{seite(fpsTabellen.indexQuellen!.karten)}</a>. Prozessoren: <a href={fpsTabellen.indexQuellen!.prozessoren} target="_blank" rel="noreferrer">{seite(fpsTabellen.indexQuellen!.prozessoren)}</a>.
        </p>
        <p>Diese Werte haben wir selbst abgeleitet:</p>
        <ul>
          {[...fpsTabellen.karten, ...fpsTabellen.prozessoren].flatMap((x) => (x.abgeleitet ? [<li key={x.chip}><strong>{x.name}</strong>: {x.abgeleitet.erklaerung} <a href={x.abgeleitet.quelle} target="_blank" rel="noreferrer">Quelle</a></li>] : []))}
        </ul>
      </details>

      <h2>So entsteht die Empfehlung</h2>
      <p>Feste Regeln, keine KI. Gesucht wird die Kombination mit dem meisten Nutzen in deinem Budget. Teile, die nicht zusammenpassen, sind ausgeschlossen. Bringt ein Aufpreis kaum etwas, bleibt das Geld übrig. Alle Regeln und Gewichte stehen im <a href="https://github.com/Jakob180/setup-planer/blob/main/docs/regeln.md">Regelwerk</a>.</p>
    </div>
  )
}
