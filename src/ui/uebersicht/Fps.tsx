import { useState } from 'react'
import { fpsTabellen } from '../../fps-daten'
import { leererEntwurf } from '../../logik/assistent'
import type { SpielErgebnis } from '../../logik/empfehlung'
import type { KeineSchaetzung, Schaetzung } from '../../logik/fps'
import { AUFLOESUNGEN, AUFLOESUNG_NAMEN, GRAFIKSTUFEN, type Aufloesung, type Gaming, type Grafikstufe, type Spiel } from '../../logik/modell'
import { Begriff } from '../Begriff'

const ZIEL = {
  erreicht: 'Dein Ziel wird erreicht.',
  moeglich: 'Dein Ziel liegt im geschätzten Bereich, sicher ist es nicht.',
  verfehlt: 'Dein Ziel wird voraussichtlich nicht erreicht.',
}
const ART: Record<Schaetzung['art'], string> = {
  gemessen: 'Aus Messungen mit genau dieser Karte.',
  umgerechnet: 'Von einer gemessenen Karte umgerechnet.',
  rahmen: 'Nur ein grober Rahmen, gemessen wurde mit anderen Einstellungen.',
}
const BREMSE = { grafikkarte: '', prozessor: ' Der Prozessor begrenzt.', spiel: ' Das Spiel selbst begrenzt.' }
const GRUND: Record<KeineSchaetzung['grund'], string> = {
  spiel: 'Keine Schätzung, zu diesem Spiel fehlen uns Messwerte.',
  grafikkarte: 'Keine Schätzung. Es fehlt eine Grafikkarte, zu der wir Messwerte haben.',
  prozessor: 'Keine Schätzung. Es fehlt ein Prozessor, zu dem wir Messwerte haben.',
}

const warumNicht = (s: KeineSchaetzung) =>
  s.grund === 'prozessor' && s.hoechstens !== null
    ? `Die Grafikkarte schafft bis zu etwa ${s.hoechstens} FPS. Weniger kann es trotzdem werden: Es fehlt ein Prozessor, zu dem wir Messwerte haben.`
    : GRUND[s.grund]

/** Ohne `onChange` nur zum Ansehen */
export function Fps({ ergebnisse, gaming, onChange }: { ergebnisse: SpielErgebnis[]; gaming: Gaming | null; onChange?: (g: Gaming | null) => void }) {
  return (
    <section className="fps">
      <h2>Geschätzte <Begriff name="fps" /></h2>
      {!gaming && <p className="leise">Wähl Spiele aus, dann schätzen wir, wie flüssig sie laufen.</p>}
      {gaming && <Balken ergebnisse={ergebnisse} gaming={gaming} />}
      {onChange && (
        <details>
          <summary>{gaming ? 'Spiele und Ziel ändern' : 'Spiele auswählen'}</summary>
          <Einstellungen gaming={gaming} onChange={onChange} />
        </details>
      )}
      {gaming && <p className="leise"><a href="#/quellen">So kommen die Werte zustande</a></p>}
    </section>
  )
}

export function LaptopFps() {
  return (
    <section>
      <h2>Geschätzte <Begriff name="fps" /></h2>
      <p>Für Laptops schätzen wir keine FPS. Dieselbe Grafikkarte ist dort je nach Kühlung und Strom unterschiedlich schnell. Such am besten einen Test zu genau diesem Modell.</p>
    </section>
  )
}

const STUFEN: Record<Grafikstufe, string> = { niedrig: 'Niedrig', mittel: 'Mittel', hoch: 'Hoch' }
const ZIELE = [60, 100, 144, 240]

function Einstellungen({ gaming, onChange }: { gaming: Gaming | null; onChange: (g: Gaming | null) => void }) {
  // Ohne Spiel gibt es nichts zu schätzen, die übrigen Einstellungen merken wir uns trotzdem.
  const [zuletzt, setzeZuletzt] = useState(gaming ?? leererEntwurf.gaming)
  const jetzt = { ...(gaming ?? zuletzt), spiele: gaming?.spiele ?? [] }
  const setze = (neu: Partial<Gaming>) => {
    const g = { ...jetzt, ...neu }
    setzeZuletzt(g)
    onChange(g.spiele.length ? g : null)
  }
  const schalte = (id: Spiel, an: boolean) => setze({ spiele: an ? [...jetzt.spiele, id] : jetzt.spiele.filter((s) => s !== id) })
  return (
    <div className="einstellungen">
      <fieldset>
        <legend>Spiele</legend>
        {fpsTabellen.spiele.map((s) => (
          <label key={s.id} className="haken"><input type="checkbox" checked={jetzt.spiele.includes(s.id)} onChange={(e) => schalte(s.id, e.target.checked)} />{s.name}</label>
        ))}
      </fieldset>
      <label className="feld"><span>Auflösung</span>
        <select value={jetzt.aufloesung} onChange={(e) => setze({ aufloesung: e.target.value as Aufloesung })}>{AUFLOESUNGEN.map((a) => <option key={a} value={a}>{AUFLOESUNG_NAMEN[a]}</option>)}</select>
      </label>
      <label className="feld"><span>Ziel</span>
        <select value={jetzt.zielFps} onChange={(e) => setze({ zielFps: Number(e.target.value) })}>{ZIELE.map((z) => <option key={z} value={z}>{z} FPS</option>)}</select>
      </label>
      <label className="feld"><span>Grafikstufe</span>
        <select value={jetzt.grafik} onChange={(e) => setze({ grafik: e.target.value as Grafikstufe })}>{GRAFIKSTUFEN.map((g) => <option key={g} value={g}>{STUFEN[g]}</option>)}</select>
      </label>
    </div>
  )
}

/** `knapp`: nur die Werte, ohne Satz dazu */
export function Balken({ ergebnisse, gaming, knapp = false }: { ergebnisse: SpielErgebnis[]; gaming: Gaming; knapp?: boolean }) {
  const skala = Math.max(gaming.zielFps * 1.25, ...ergebnisse.map((e) => (e.schaetzung.art === 'keine' ? 0 : e.schaetzung.bis)))
  const prozent = (x: number) => `${(x / skala) * 100}%`
  return (
    <>
      <p className="leise">{AUFLOESUNG_NAMEN[gaming.aufloesung]}, Ziel {gaming.zielFps} FPS (Strich im Balken). Schätzungen, keine Garantie.</p>
      <ul>
        {ergebnisse.map(({ spiel, schaetzung: s, ziel }) => {
          const info = fpsTabellen.spiele.find((x) => x.id === spiel)!
          return (
            <li key={spiel}>
              <h3>{info.name} <small>{info.stufen[gaming.grafik]}</small></h3>
              {s.art === 'keine' ? <p>{warumNicht(s)}</p> : (
                <>
                  <p className="bereich">{s.von} bis {s.bis} FPS</p>
                  <div className={`balken ${s.art}`} aria-hidden="true">
                    <span style={{ left: prozent(s.von), width: prozent(s.bis - s.von) }} />
                    <i style={{ left: prozent(gaming.zielFps) }} />
                  </div>
                  {!knapp && <p>{ziel && ZIEL[ziel]} {ART[s.art]}{BREMSE[s.begrenztDurch]}</p>}
                </>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
