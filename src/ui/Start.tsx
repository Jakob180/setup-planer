import { useDeferredValue, useMemo, useState } from 'react'
import { bewerte, empfehle, produktVon } from '../logik/empfehlung'
import { euro, type Antworten } from '../logik/modell'
import { titelVon, useZaehler } from './format'
import { geheZu } from './route'
import { Zeichnung, type Position } from './Zeichnung'
import { welt, type Zustand } from './zustand'

const VORLIEBEN: Antworten['vorlieben'] = { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true }
const BEISPIELE = {
  spielen: {
    name: 'Zum Spielen',
    text: 'Beispiel: Cyberpunk 2077 in Full HD, mit Monitor, Tastatur, Maus und Headset',
    antworten: { umfang: ['pc', 'monitor', 'tastatur', 'maus', 'headset'], vorhanden: [], zwecke: ['gaming'], gaming: { spiele: ['cyberpunk'], aufloesung: 'fhd', zielFps: 144, grafik: 'hoch' }, office: null, vorlieben: VORLIEBEN },
  },
  arbeiten: {
    name: 'Fürs Büro',
    text: 'Beispiel: Browser und Office, 6 Stunden am Tag, mit zwei Monitoren, Tastatur und Maus',
    antworten: { umfang: ['pc', 'monitor', 'tastatur', 'maus'], vorhanden: [], zwecke: ['office'], gaming: null, office: { programme: ['browser', 'office'], monitore: 2, stundenProTag: 6 }, vorlieben: VORLIEBEN },
  },
} satisfies Record<string, { name: string; text: string; antworten: Omit<Antworten, 'budgetCent'> }>

export function Start({ zustand }: { zustand: Zustand }) {
  const [art, setzeArt] = useState<keyof typeof BEISPIELE>('spielen')
  const [budget, setzeBudget] = useState(1700)
  const beispiel = BEISPIELE[art]
  const ruhig = useDeferredValue(budget)

  const { positionen, preisCent, fehltCent } = useMemo(() => {
    const e = empfehle({ ...beispiel.antworten, budgetCent: ruhig * 100 }, welt)
    if (e.art === 'unmoeglich') return { positionen: [], preisCent: 0, fehltCent: 0 }
    const setup = e.art === 'ok' ? e.setup : e.guenstigstes
    const liste = setup.positionen.flatMap((p, i): Position[] => {
      const produkt = produktVon(p, welt)
      return produkt ? [{ nr: i + 1, menge: p.menge, produkt }] : []
    })
    return { positionen: liste, preisCent: bewerte(setup, welt).preisCent, fehltCent: e.art === 'zu-teuer' ? e.fehltCent : 0 }
  }, [beispiel, ruhig])
  const preis = useZaehler(preisCent)

  function losgehts() {
    zustand.aendere({ budget: budget.toLocaleString('de-DE') })
    geheZu('assistent')
  }

  return (
    <div className="start">
      <section className="auftakt">
        <h1 tabIndex={-1}>Sag, was du ausgeben willst. Du bekommst ein Setup, das zusammenpasst.</h1>
        <p>Ein paar Fragen, dann steht die Stückliste: jedes Teil mit Preis, Shop und einem Satz, warum es dabei ist.</p>
        <div className="knoepfe">
          <button type="button" className="haupt" onClick={losgehts}>Setup planen</button>
          {zustand.setup && <a className="knopf" href="#/ergebnis">Mein letztes Setup öffnen</a>}
        </div>
      </section>

      <section className="probe" aria-labelledby="probe-titel">
        <h2 id="probe-titel">Schieb am Budget</h2>
        <fieldset className="umschalter">
          <legend className="nur-vorlesen">Beispiel wählen</legend>
          {(Object.keys(BEISPIELE) as (keyof typeof BEISPIELE)[]).map((k) => (
            <label key={k}><input type="radio" name="beispiel" checked={art === k} onChange={() => setzeArt(k)} /><span>{BEISPIELE[k].name}</span></label>
          ))}
        </fieldset>
        <label className="regler">
          <span>Budget <strong>{budget.toLocaleString('de-DE')} €</strong></span>
          <input type="range" min={600} max={3000} step={50} value={budget} onChange={(e) => setzeBudget(Number(e.target.value))} />
        </label>
        <p className="leise">{beispiel.text}</p>
        <Zeichnung positionen={positionen} />
        <p className="summe">
          {fehltCent > 0
            ? <><strong>{euro(preis)}</strong> kostet das günstigste, das funktioniert. Es fehlen {euro(fehltCent)}.</>
            : <><strong>{euro(preis)}</strong> für alles. {euro(budget * 100 - preisCent)} bleiben übrig.</>}
        </p>
        <ol className="kurzliste">
          {positionen.map((p) => <li key={p.nr} value={p.nr}>{p.menge > 1 && `${p.menge} × `}{titelVon(p.produkt)}</li>)}
        </ol>
      </section>
    </div>
  )
}
