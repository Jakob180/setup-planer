import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { PREISSTAND } from '../../katalog'
import { bewerte, produktVon } from '../../logik/empfehlung'
import { kaufstand } from '../../logik/kauf'
import { euro, zahl, type Setup } from '../../logik/modell'
import { BEISPIELE } from '../beispiele'
import { datum, platzName, titelVon, useZaehler } from '../format'
import { nummern } from '../gruppen'
import { geheZu } from '../route'
import { Buehne } from '../uebersicht/Buehne'
import { Regler } from '../uebersicht/Regler'
import { gezeigt, mitMaus, useIstGezeigt, useVorschau } from '../zeiger'
import { welt, type Zustand } from '../zustand'
import { vorschlag } from './proben'

/** Zur Begrüßung läuft das Budget einmal hoch, damit man sieht, was der Regler tut. */
const [VON, BIS, SCHRITT] = [140000, 200000, 5000]
/** Erst geht das Licht an und die Teile zeichnen sich, dann läuft der Regler los. */
const [ANFANG_MS, TAKT_MS] = [1400, 130]
let vorgefuehrt = false

const ruhig = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Das Zimmer am Abend. Überschrift, Regler, Zeichnung und Liste zeigen immer dasselbe Budget. */
export function Held({ zustand, los }: { zustand: Zustand; los: ReactNode }) {
  const [wofuer, setzeWofuer] = useState(BEISPIELE[0]!)
  const [laeuft, setzeLaeuft] = useState(() => !vorgefuehrt && !ruhig())
  const [setup, setzeSetup] = useState(() => vorschlag(wofuer.antworten, laeuft ? VON : BIS))
  const bild = useVorschau(setup)?.setup ?? setup
  const { preisCent, restCent } = useMemo(() => bewerte(bild, welt), [bild])
  const preis = useZaehler(preisCent)
  const kauf = useMemo(() => kaufstand(bild, welt), [bild])
  const budget = setup.budgetCent ?? BIS

  function halt() {
    vorgefuehrt = true
    setzeLaeuft(false)
  }
  useEffect(() => {
    if (!laeuft) return
    const uhr = setTimeout(() => {
      setzeSetup(vorschlag(wofuer.antworten, budget + SCHRITT))
      if (budget + SCHRITT < BIS) return
      vorgefuehrt = true
      setzeLaeuft(false)
    }, budget === VON ? ANFANG_MS : TAKT_MS)
    return () => clearTimeout(uhr)
  }, [laeuft, wofuer, budget])

  function uebernimm() {
    if (setup.antworten && zustand.planeBeispiel(setup.antworten)) geheZu('')
  }

  return (
    // Sobald jemand selbst etwas tut, ist die Vorführung vorbei.
    <section className="held abend" onPointerDownCapture={halt} onKeyDownCapture={halt}>
      <h1 tabIndex={-1}>Das bekommst du für <span className="summe">{zahl((bild.budgetCent ?? budget) / 100)} €</span></h1>
      <div className="worum">
        <p>Der Setup-Planer stellt dir PC, Monitor und Zubehör so zusammen, dass alles passt und das Geld reicht. Zieh am Regler und schau zu.</p>
        {los}
        <p className="leise">Kostenlos und ohne Anmeldung</p>
      </div>
      <div className="stellen">
        <fieldset className="umschalter">
          <legend className="nur-vorlesen">Wofür brauchst du es?</legend>
          {BEISPIELE.map((b) => (
            <label key={b.kurz}>
              <input type="radio" name="wofuer" checked={b === wofuer} onChange={() => { setzeWofuer(b); setzeSetup(vorschlag(b.antworten, budget)) }} />
              <span>{b.kurz}</span>
            </label>
          ))}
        </fieldset>
        <Regler plan={setup} preisCent={preisCent} kauf={kauf} onFertig={(cent) => setzeSetup(vorschlag(wofuer.antworten, cent))} />
        <p className="preis"><span aria-hidden="true">{euro(preis)}</span><span className="nur-vorlesen">Gesamtpreis {euro(preisCent)}</span></p>
        <p>
          {restCent !== null && restCent < 0
            ? 'Mit diesem Budget geht es sich nicht ganz aus. Das hier ist das günstigste Setup, das passt.'
            : <><strong>{euro(restCent ?? 0)}</strong> bleiben übrig.</>}
        </p>
      </div>
      <Buehne setup={setup} mitPreis zahlen={() => null} />
      <Beute setup={bild} />
      <p className="mitnehmen">
        <button type="button" onClick={uebernimm}>Dieses Setup übernehmen</button>
        <span className="leise">Preise vom {datum(PREISSTAND)}, mit Umsatzsteuer, ohne Versand.</span>
      </p>
    </section>
  )
}

/** Was hinter den Nummern in der Zeichnung steckt */
function Beute({ setup }: { setup: Setup }) {
  const nr = nummern(setup)
  return (
    <ol className="beute" aria-label="Die Teile">
      {setup.positionen.toSorted((a, b) => nr.get(a.id)! - nr.get(b.id)!).map((p) => (
        <Stueck key={p.id} id={p.id} nr={nr.get(p.id)!} art={platzName(p, setup)} name={titelVon(produktVon(p, welt)!)} menge={p.menge} />
      ))}
    </ol>
  )
}

function Stueck({ id, nr, art, name, menge }: { id: string; nr: number; art: string; name: string; menge: number }) {
  return (
    <li className={useIstGezeigt(id) ? 'gezeigt' : undefined} onPointerMove={mitMaus(() => gezeigt.setze(id))} onPointerLeave={mitMaus(() => gezeigt.setze(null))}>
      <span className="nr" aria-hidden="true">{nr}</span>
      <p><span className="leise">{art}</span> {/* Der Schlüssel lässt nur aufleuchten, was sich ändert. */}<span key={name} className="name">{menge > 1 && `${menge} × `}{name}</span></p>
    </li>
  )
}
