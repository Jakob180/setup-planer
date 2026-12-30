import { useMemo } from 'react'
import { geaendert } from '../../logik/bauen'
import { bewerte, empfehle, festeAus, guenstiger, staerker, type Aenderung, type Bewertung, type Empfehlung, type Schritt } from '../../logik/empfehlung'
import { kaufstand, type Kaufstand } from '../../logik/kauf'
import { euro, zahl, type Antworten, type Setup } from '../../logik/modell'
import { unberuehrt } from '../../logik/setups'
import { BEISPIELE } from '../beispiele'
import { BetragFeld } from '../BetragFeld'
import { titelVon, useZaehler } from '../format'
import { mitMaus, mitTasten, vorschau } from '../zeiger'
import { welt, type Zustand } from '../zustand'
import type { Anblick } from './Buehne'
import { Regler } from './Regler'
import { Uebersicht } from './Uebersicht'

export function Plan({ zustand }: { zustand: Zustand }) {
  const { plan } = zustand
  const leer = plan.positionen.length === 0
  return (
    <Uebersicht
      zustand={zustand} art="plan"
      titel={unberuehrt(plan) && zustand.sammlung.plaene.length === 1 ? 'Stell dein Setup zusammen. Wir prüfen, ob alles passt.' : plan.name}
      hinweis={(b) => <ZuTeuer zustand={zustand} bewertung={b} />}
      einstieg={leer && <Einstieg zustand={zustand} />}
      zahlen={(a) => a.setup.positionen.length > 0 && <Kosten zustand={zustand} anblick={a} />}
      rand={(b) => b.wuensche.length > 0 && (
        <section>
          <h2>Deine Wünsche</h2>
          <ul className="wuensche">
            {b.wuensche.map((w) => <li key={w.text} className={w.erfuellt ? 'ja' : 'nein'}><span className="nur-vorlesen">{w.erfuellt ? 'Erfüllt: ' : 'Nicht ganz erfüllt: '}</span>{w.text}</li>)}
          </ul>
        </section>
      )}
    />
  )
}

const beispiele = new Map<string, Setup | null>()
/** Gerechnet wird erst, wenn jemand hinzeigt, und nur einmal. */
function beispiel(name: string, antworten: Antworten): Setup | null {
  if (!beispiele.has(name)) {
    const e = empfehle(antworten, welt)
    beispiele.set(name, e.art === 'ok' ? e.setup : null)
  }
  return beispiele.get(name)!
}

function Einstieg({ zustand }: { zustand: Zustand }) {
  const { plan } = zustand
  const zeige = (name: string, antworten: Antworten) => {
    const setup = beispiel(name, antworten)
    if (setup && vorschau.hole()?.setup !== setup) vorschau.setze({ zu: plan, setup })
  }
  const weg = () => vorschau.setze(null)
  return (
    <div className="einstieg">
      <p>Tipp auf ein Plus und such dir ein Teil aus. Oder beantworte ein paar Fragen, dann füllt der Assistent den Plan passend zu deinem Budget.</p>
      <div className="knoepfe">
        <a className="knopf haupt" href="#/assistent">Assistent starten</a>
        {BEISPIELE.map((b) => (
          <button
            key={b.name} type="button" onClick={() => zustand.planeBeispiel(b.antworten)}
            onPointerMove={mitMaus(() => zeige(b.name, b.antworten))} onPointerLeave={mitMaus(weg)} onFocus={mitTasten(() => zeige(b.name, b.antworten))} onBlur={weg}
          >{b.name}</button>
        ))}
      </div>
    </div>
  )
}

/** Alles rund ums Geld. In der Vorschau stehen hier schon die neuen Zahlen, bedient wird immer der echte Plan. */
function Kosten({ zustand, anblick: { setup, bewertung, statt } }: { zustand: Zustand; anblick: Anblick }) {
  const { plan } = zustand
  const preis = useZaehler(bewertung.preisCent)
  const { restCent } = bewertung
  const kauf = useMemo(() => kaufstand(setup, welt), [setup])
  const echt = useMemo(() => bewerte(plan, welt).preisCent, [plan])
  const leer = plan.positionen.length === 0
  return (
    <div className="kosten geld">
      <p className="preis">
        <span aria-hidden="true">{euro(preis)}</span>
        <span className="nur-vorlesen" aria-live="polite">Gesamtpreis {euro(echt)}</span>
        {statt && !leer && bewertung.preisCent !== echt && <small aria-hidden="true">{bewertung.preisCent > echt ? '+' : '−'}{zahl(Math.round(Math.abs(bewertung.preisCent - echt) / 100))} €</small>}
      </p>
      {!leer && plan.budgetCent !== null && <Regler plan={plan} preisCent={bewertung.preisCent} kauf={kauf} onFertig={zustand.planeFuer} />}
      {restCent !== null && <p className="rest">{restCent >= 0 ? <><strong>{euro(restCent)}</strong> bleiben übrig.{statt && !leer && mehrBringtNichts(statt, setup) && ' Mehr Geld bringt hier nichts.'}</> : <strong className="fehler-text">{euro(-restCent)} über deinem Budget</strong>}</p>}
      {!leer && (
        <>
          <BetragFeld label="Budget" platzhalter="ohne Grenze" wert={setup.budgetCent} onChange={zustand.planeFuer} />
          <Regie zustand={zustand} preisCent={preis} />
          <div className="kleingedrucktes">
            {kauf.erledigt > 0 && <Einkauf kauf={kauf} />}
            {bewertung.ohnePreis.length > 0 && <p className="leise">Ohne Preis und nicht mitgezählt: {bewertung.ohnePreis.join(', ')}.</p>}
            <p className="leise">Alle Preise mit Umsatzsteuer, ohne Versand.</p>
          </div>
        </>
      )}
    </div>
  )
}

const mehrBringtNichts = (jetzt: Setup, neu: Setup) => (neu.budgetCent ?? 0) > (jetzt.budgetCent ?? 0) && geaendert(jetzt, neu).length === 0

function Einkauf({ kauf: { bezahltCent, offenCent, erledigt, gesamt, ohneBetrag } }: { kauf: Kaufstand }) {
  return (
    <>
      <p>
        <strong>{euro(bezahltCent)}</strong> bezahlt. {erledigt === gesamt ? 'Alles ist bestellt oder gekauft' : `${erledigt} von ${gesamt} Teilen ${erledigt === 1 ? 'ist' : 'sind'} bestellt oder gekauft`}
        {offenCent > 0 ? <>, offen sind noch rund <strong>{euro(offenCent)}</strong>.</> : '.'}
      </p>
      {ohneBetrag > 0 && <p className="leise">{ohneBetrag === 1 ? 'Bei einem davon fehlt' : `Bei ${ohneBetrag} davon fehlt`} der bezahlte Betrag. Bis dahin zählt der Preis aus der Liste.</p>}
    </>
  )
}

const satz = ({ von, zu }: Aenderung) =>
  von && zu ? `${titelVon(zu)} statt ${titelVon(von)}` : zu ? `${titelVon(zu)} kommt dazu` : von ? `${titelVon(von)} fällt weg` : ''

/** Preis und die zwei Knöpfe. Am Handy bleibt diese Leiste unten stehen. */
function Regie({ zustand, preisCent }: { zustand: Zustand; preisCent: number }) {
  const { plan } = zustand
  const schritte = useMemo(() => ({ guenstiger: guenstiger(plan, welt), staerker: staerker(plan, welt) }), [plan])
  const schalte = (text: string, s: Schritt | null) =>
    s && zustand.aendere('plan', s.setup, { text, zeilen: s.aenderungen.map(satz), geaendert: s.aenderungen.map((a) => a.platz) })
  return (
    <>
      <div className="regie">
        <p className="regie-preis" aria-hidden="true">{euro(preisCent)}</p>
        {plan.antworten ? (
          <div className="knoepfe">
            <button type="button" disabled={!schritte.guenstiger} onClick={() => schalte('Günstiger getauscht:', schritte.guenstiger)}>Günstiger</button>
            <button type="button" disabled={!schritte.staerker} onClick={() => schalte('Stärker getauscht:', schritte.staerker)}>Stärker</button>
          </div>
        ) : <a className="knopf" href="#/assistent">Assistent</a>}
      </div>
      <p className="leise regie-text">{plan.antworten ? grenzeErreicht(!schritte.guenstiger, !schritte.staerker) : 'Der Assistent ergänzt, was noch fehlt, und lässt deine Teile auf Wunsch stehen.'}</p>
    </>
  )
}

function grenzeErreicht(unten: boolean, oben: boolean): string {
  if (unten && oben) return 'Mit deinen Angaben und festgelegten Teilen gibt es keine Alternativen im Katalog.'
  if (unten) return 'Günstiger geht es mit deinen Angaben und festgelegten Teilen nicht.'
  if (oben) return 'Mehr Leistung gibt unser Katalog dafür nicht her.'
  return 'Jeder Klick tauscht das Teil, bei dem es am meisten bringt. Was du festlegst, bleibt.'
}

function ZuTeuer({ zustand, bewertung }: { zustand: Zustand; bewertung: Bewertung }) {
  const { plan } = zustand
  const drueber = bewertung.restCent !== null && bewertung.restCent < 0
  // Die Suche ist die teuerste Rechnung der Seite, deshalb nur, wenn das Geld wirklich nicht reicht.
  const empfehlung = useMemo(() => (drueber && plan.antworten ? empfehle(plan.antworten, welt, festeAus(plan)) : null), [drueber, plan])
  if (!plan.antworten || !empfehlung || empfehlung.art === 'unmoeglich') return null
  if (empfehlung.art === 'ok') {
    return (
      <section className="zu-teuer">
        <p>Der Plan liegt über deinem Budget. Mit anderen Teilen ginge es sich aus, was du festgelegt hast, bliebe dabei stehen.</p>
        <p><button type="button" onClick={zustand.planeRest}>Rest passend neu planen</button></p>
      </section>
    )
  }
  return <Fehlbetrag empfehlung={empfehlung} antworten={plan.antworten} uebernimm={zustand.uebernimm} />
}

function Fehlbetrag({ empfehlung: { fehltCent, streichungen }, antworten, uebernimm }: {
  empfehlung: Extract<Empfehlung, { art: 'zu-teuer' }>; antworten: Antworten; uebernimm: (a: Antworten) => void
}) {
  const noetig = antworten.budgetCent + fehltCent
  const aufgerundet = Math.ceil(noetig / 1000) * 1000
  return (
    <section className="zu-teuer">
      <h2>Das Budget reicht noch nicht</h2>
      <p>Es fehlen <strong>{euro(fehltCent)}</strong>. Das günstigste Setup, das alle deine Angaben erfüllt, kostet {euro(noetig)}. Das kannst du tun:</p>
      <ul>
        <li>
          <span>Budget auf {euro(aufgerundet)} erhöhen</span>
          <button type="button" onClick={() => uebernimm({ ...antworten, budgetCent: aufgerundet })}>Übernehmen</button>
        </li>
        {streichungen.map((s) => (
          <li key={s.text}>
            <span>{s.text} <small>spart {euro(s.ersparnisCent)}{s.reicht ? ', das reicht' : ', das allein reicht nicht'}</small></span>
            <button type="button" onClick={() => uebernimm(s.antworten)} aria-label={`Übernehmen: ${s.text}`}>Übernehmen</button>
          </li>
        ))}
      </ul>
      <p className="leise">Du kannst mehrere Punkte nacheinander übernehmen.</p>
    </section>
  )
}
