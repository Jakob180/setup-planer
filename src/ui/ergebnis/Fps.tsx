import { fpsTabellen } from '../../fps-daten'
import type { SpielErgebnis } from '../../logik/empfehlung'
import type { KeineSchaetzung, Schaetzung } from '../../logik/fps'
import { AUFLOESUNG_NAMEN, type Antworten } from '../../logik/modell'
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
  grafikkarte: 'Keine Schätzung, zu dieser Grafikkarte fehlen uns Messwerte.',
  prozessor: 'Keine Schätzung, zu diesem Prozessor fehlen uns Messwerte.',
}

export function Fps({ ergebnisse, gaming }: { ergebnisse: SpielErgebnis[]; gaming: NonNullable<Antworten['gaming']> }) {
  const skala = Math.max(gaming.zielFps * 1.25, ...ergebnisse.map((e) => (e.schaetzung.art === 'keine' ? 0 : e.schaetzung.bis)))
  const prozent = (x: number) => `${(x / skala) * 100}%`
  return (
    <section className="fps">
      <h2>Geschätzte <Begriff name="fps" /></h2>
      <p className="leise">{AUFLOESUNG_NAMEN[gaming.aufloesung]}, Ziel {gaming.zielFps} FPS (Strich im Balken). Schätzungen, keine Garantie.</p>
      <ul>
        {ergebnisse.map(({ spiel, schaetzung: s, ziel }) => {
          const info = fpsTabellen.spiele.find((x) => x.id === spiel)!
          return (
            <li key={spiel}>
              <h3>{info.name} <small>{info.stufen[gaming.grafik]}</small></h3>
              {s.art === 'keine' ? <p>{GRUND[s.grund]}</p> : (
                <>
                  <p className="bereich">{s.von} bis {s.bis} FPS</p>
                  <div className={`balken ${s.art}`} aria-hidden="true">
                    <span style={{ left: prozent(s.von), width: prozent(s.bis - s.von) }} />
                    <i style={{ left: prozent(gaming.zielFps) }} />
                  </div>
                  <p>{ziel && ZIEL[ziel]} {ART[s.art]}{BREMSE[s.begrenztDurch]}</p>
                </>
              )}
            </li>
          )
        })}
      </ul>
      <p className="leise"><a href="#/quellen">So kommen die Werte zustande</a></p>
    </section>
  )
}
