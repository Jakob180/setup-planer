import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { setzeGaming } from '../../logik/bauen'
import { bewerte, produktVon, type Bewertung } from '../../logik/empfehlung'
import type { Position, Produkt } from '../../logik/modell'
import { geheZu, waehlen } from '../route'
import { Zeichnung, type Position as Zeichenposition } from '../Zeichnung'
import { welt, type Art, type Zustand } from '../zustand'
import { Fps } from './Fps'
import { Pruefungen, Stoerung } from './Pruefungen'
import { Teileliste } from './Teileliste'

/** Der gemeinsame Aufbau von Plan und jetzigem Setup: oben Zahlen und Zeichnung, darunter Teile und Prüfungen. */
export function Uebersicht({ zustand, art, titel, kopf, hinweis, zusatz, rand }: {
  zustand: Zustand; art: Art; titel: string
  kopf: (b: Bewertung) => ReactNode
  hinweis?: (b: Bewertung) => ReactNode
  zusatz?: (position: Position, produkt: Produkt) => ReactNode
  rand?: (b: Bewertung) => ReactNode
}) {
  const setup = zustand[art]
  const { meldung } = zustand
  const wurzel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (meldung?.fokus) wurzel.current?.querySelector<HTMLElement>(`[data-platz="${meldung.fokus}"]`)?.focus()
  }, [meldung])
  const bewertung = useMemo(() => bewerte(setup, welt), [setup])
  const positionen = setup.positionen.flatMap((p, i): Zeichenposition[] => {
    const produkt = produktVon(p, welt)
    return produkt ? [{ id: p.id, nr: i + 1, menge: p.menge, produkt }] : []
  })
  const hatPc = setup.positionen.some((p) => p.kategorie === 'cpu' || p.kategorie === 'grafikkarte')
  return (
    <div className="uebersicht" ref={wurzel}>
      <div className="oben">
        <div className="ueberblick">
          <h1 tabIndex={-1} data-platz="titel">{titel}</h1>
          {kopf(bewertung)}
          <Stoerung pruefungen={bewertung.pruefungen} />
        </div>
        {hinweis?.(bewertung)}
        <Zeichnung positionen={positionen} onWahl={(k, id) => geheZu(waehlen(art === 'bestand' ? 'jetzt' : '', k, id).slice(2))} />
      </div>
      <div className="spalten">
        <Teileliste zustand={zustand} art={art} pruefungen={bewertung.pruefungen} zusatz={zusatz} />
        <aside>
          <Pruefungen pruefungen={bewertung.pruefungen} art={art} planeRest={art === 'plan' && setup.antworten ? zustand.planeRest : null} />
          {hatPc && <Fps ergebnisse={bewertung.fps} gaming={setup.gaming} onChange={(g) => zustand.aendere(art, setzeGaming(setup, g))} />}
          {rand?.(bewertung)}
        </aside>
      </div>
    </div>
  )
}
