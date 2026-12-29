import { useMemo, useRef } from 'react'
import { bewerte, empfehle, produktVon, type Aenderung, type Bewertung, type Empfehlung } from '../../logik/empfehlung'
import { euro, type Antworten, type Setup } from '../../logik/modell'
import { titelVon, useZaehler } from '../format'
import { richtungen, welt, type LetzterSchritt, type Zustand } from '../zustand'
import { Zeichnung, type Position } from '../Zeichnung'
import { Fps } from './Fps'
import { Pruefungen } from './Pruefungen'
import { Stueckliste } from './Stueckliste'

export function Ergebnis({ zustand }: { zustand: Zustand }) {
  if (zustand.setup) return <MitSetup zustand={zustand} setup={zustand.setup} />
  return (
    <section className="text">
      <h1 tabIndex={-1}>{zustand.unmoeglich ? 'So geht es sich nicht aus' : 'Noch kein Setup'}</h1>
      <p>{zustand.unmoeglich ?? 'Beantworte ein paar Fragen, dann steht hier deine Stückliste.'}</p>
      <p><a className="knopf haupt" href={zustand.unmoeglich ? '#/assistent/vorhanden' : '#/assistent'}>{zustand.unmoeglich ? 'Vorhandene Teile ändern' : 'Setup planen'}</a></p>
    </section>
  )
}

function MitSetup({ zustand, setup }: { zustand: Zustand; setup: Setup }) {
  const bewertung = useMemo(() => bewerte(setup, welt), [setup])
  const empfehlung = useMemo(() => (setup.antworten ? empfehle(setup.antworten, welt) : null), [setup.antworten])
  const schritte = useMemo(() => ({ guenstiger: richtungen.guenstiger(setup, welt), staerker: richtungen.staerker(setup, welt) }), [setup])
  const liste = useRef<HTMLOListElement>(null)
  const zuTeuer = empfehlung?.art === 'zu-teuer' && bewertung.restCent < 0 ? empfehlung : null

  const positionen = setup.positionen.flatMap((p, i): Position[] => {
    const produkt = produktVon(p, welt)
    return produkt ? [{ nr: i + 1, menge: p.menge, produkt }] : []
  })

  function zeige(nr: number) {
    const eintrag = liste.current?.querySelector<HTMLElement>(`[data-nr="${nr}"]`)
    eintrag?.scrollIntoView({ block: 'center', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    eintrag?.focus({ preventScroll: true })
  }

  return (
    <div className="ergebnis">
      <h1 tabIndex={-1}>{zuTeuer ? 'Das Budget reicht noch nicht' : 'Dein Setup'}</h1>
      {zuTeuer && <ZuTeuer empfehlung={zuTeuer} budgetCent={setup.budgetCent} antworten={setup.antworten!} uebernimm={zustand.uebernimm} />}

      <div className="oben">
        <div className="ueberblick">
          <Kosten setup={setup} bewertung={bewertung} staerkerGeht={schritte.staerker !== null} />
          <div className="regie">
            <p className="regie-preis" aria-hidden="true">{euro(bewertung.preisCent)}</p>
            <div className="knoepfe">
              <button type="button" disabled={!schritte.guenstiger} onClick={() => schritte.guenstiger && zustand.schalte('guenstiger', schritte.guenstiger)}>Günstiger</button>
              <button type="button" disabled={!schritte.staerker} onClick={() => schritte.staerker && zustand.schalte('staerker', schritte.staerker)}>Stärker</button>
            </div>
          </div>
          <p className="leise">{grenzeErreicht(!schritte.guenstiger, !schritte.staerker)}</p>
          <LetzteAenderung letzter={zustand.letzter} zurueck={zustand.kannZurueck ? zustand.zurueck : null} />
        </div>
        <Zeichnung positionen={positionen} onWahl={zeige} />
      </div>
      <div className="spalten">
        <Stueckliste ref={liste} setup={setup} pruefungen={bewertung.pruefungen} geaendert={zustand.letzter?.aenderungen.map((a) => a.platz) ?? []} />
        <aside>
          {bewertung.fps.length > 0 && setup.antworten?.gaming && <Fps ergebnisse={bewertung.fps} gaming={setup.antworten.gaming} />}
          <Pruefungen pruefungen={bewertung.pruefungen} />
          {bewertung.wuensche.length > 0 && (
            <section>
              <h2>Deine Wünsche</h2>
              <ul className="wuensche">
                {bewertung.wuensche.map((w) => <li key={w.text} className={w.erfuellt ? 'ja' : 'nein'}><span className="nur-vorlesen">{w.erfuellt ? 'Erfüllt: ' : 'Nicht ganz erfüllt: '}</span>{w.text}</li>)}
              </ul>
            </section>
          )}
          <p><a className="knopf" href="#/assistent">Antworten ändern</a></p>
        </aside>
      </div>
    </div>
  )
}

function grenzeErreicht(unten: boolean, oben: boolean): string {
  if (unten && oben) return 'Mit deinen Anforderungen gibt es keine Alternativen im Katalog.'
  if (unten) return 'Günstiger geht es mit deinen Anforderungen nicht.'
  if (oben) return 'Mehr Leistung gibt unser Katalog nicht her.'
  return 'Jeder Klick tauscht das Teil, bei dem es am meisten bringt.'
}

function Kosten({ setup, bewertung, staerkerGeht }: { setup: Setup; bewertung: Bewertung; staerkerGeht: boolean }) {
  const zielOffen = bewertung.fps.some((f) => f.ziel === 'moeglich' || f.ziel === 'verfehlt')
  const preis = useZaehler(bewertung.preisCent)
  const { restCent } = bewertung
  return (
    <div className="kosten">
      <p className="preis"><span aria-hidden="true">{euro(preis)}</span><span className="nur-vorlesen" aria-live="polite">Gesamtpreis {euro(bewertung.preisCent)}</span></p>
      <div className={restCent < 0 ? 'anteil drueber' : 'anteil'} aria-hidden="true"><span style={{ width: `${Math.min(100, (bewertung.preisCent / setup.budgetCent) * 100)}%` }} /></div>
      <p>
        {restCent >= 0
          ? <>Von {euro(setup.budgetCent)} bleiben <strong>{euro(restCent)}</strong> übrig.</>
          : <strong className="fehler-text">{euro(-restCent)} über deinem Budget von {euro(setup.budgetCent)}</strong>}
      </p>
      {restCent > setup.budgetCent * 0.15 && (
        <p className="leise">
          {zielOffen && staerkerGeht
            ? 'Dein FPS-Ziel ist nicht sicher erreicht. Mehr Sicherheit kostet überproportional viel, mit „Stärker“ kannst du es trotzdem versuchen.'
            : 'Mehr auszugeben würde für deine Angaben kaum etwas bringen.'}
        </p>
      )}
      {bewertung.ohnePreis.length > 0 && <p className="leise">Ohne Preis und nicht mitgezählt: {bewertung.ohnePreis.join(', ')}.</p>}
      <p className="leise">Alle Preise mit Umsatzsteuer, ohne Versand.</p>
    </div>
  )
}

function LetzteAenderung({ letzter, zurueck }: { letzter: LetzterSchritt | null; zurueck: (() => void) | null }) {
  const satz = ({ von, zu }: Aenderung) =>
    von && zu ? `${titelVon(zu)} statt ${titelVon(von)}` : zu ? `${titelVon(zu)} kommt dazu` : von ? `${titelVon(von)} fällt weg` : ''
  return (
    <div className="aenderung" aria-live="polite">
      {letzter && (
        <>
          <p>{letzter.richtung === 'guenstiger' ? 'Günstiger' : 'Stärker'} getauscht:</p>
          <ul>{letzter.aenderungen.map((a) => <li key={a.platz}>{satz(a)}</li>)}</ul>
        </>
      )}
      {zurueck && <button type="button" className="schlicht" onClick={zurueck}>Rückgängig machen</button>}
    </div>
  )
}

function ZuTeuer({ empfehlung, budgetCent, antworten, uebernimm }: {
  empfehlung: Extract<Empfehlung, { art: 'zu-teuer' }>; budgetCent: number; antworten: Antworten; uebernimm: (a: Antworten) => void
}) {
  const { fehltCent, streichungen } = empfehlung
  const noetig = budgetCent + fehltCent
  const aufgerundet = Math.ceil(noetig / 1000) * 1000
  return (
    <section className="zu-teuer">
      <p>
        Es fehlen <strong>{euro(fehltCent)}</strong>. Unten siehst du das günstigste Setup, das alle deine Angaben erfüllt. Es kostet {euro(noetig)}.
      </p>
      <h2>Das kannst du tun</h2>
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
