import { useMemo, useState, type ReactNode } from 'react'
import { setzeGaming } from '../../logik/bauen'
import { bewerte, type Bewertung } from '../../logik/empfehlung'
import type { Position, Produkt, Setup } from '../../logik/modell'
import { geheZu, waehlen } from '../route'
import { TeilenFenster } from '../setups/TeilenFenster'
import { welt, type Art, type Zustand } from '../zustand'
import { Buehne, type Anblick } from './Buehne'
import { Fps, LaptopFps } from './Fps'
import { Pruefungen } from './Pruefungen'
import { Teileliste } from './Teileliste'

/** Der gemeinsame Aufbau von Plan und jetzigem Setup. Am PC steht die Bühne neben den Teilen, sonst darüber. */
export function Uebersicht({ zustand, art, titel, einstieg, zahlen, hinweis, zusatz, rand }: {
  zustand: Zustand; art: Art; titel: string
  /** Erklärt, wie es losgeht, solange noch nichts da ist */
  einstieg?: ReactNode
  zahlen: (a: Anblick) => ReactNode
  hinweis?: (b: Bewertung) => ReactNode
  zusatz?: (position: Position, produkt: Produkt) => ReactNode
  rand?: (b: Bewertung) => ReactNode
}) {
  const setup = zustand[art]
  const [teilt, setzeTeilt] = useState(false)
  const bewertung = useMemo(() => bewerte(setup, welt), [setup])
  return (
    <div className="uebersicht">
      <div className="ueberblick">
        <h1 tabIndex={-1} data-platz="titel">{titel}</h1>
        {(setup.positionen.length > 0 || (art === 'plan' && zustand.sammlung.plaene.length > 1)) && (
          <p className="handgriffe">
            {setup.positionen.length > 0 && <button type="button" className="schlicht" onClick={() => setzeTeilt(true)}>Teilen</button>}
            {art === 'plan' && <a href="#/setups">{zustand.sammlung.plaene.length > 1 ? `Alle ${zustand.sammlung.plaene.length} Setups` : 'Umbenennen, kopieren, sichern'}</a>}
          </p>
        )}
        {einstieg}
      </div>
      <Buehne setup={setup} mitPreis={art === 'plan'} zahlen={zahlen} onWahl={(k, id) => geheZu(waehlen(art === 'bestand' ? 'jetzt' : '', k, id).slice(2))} />
      {hinweis?.(bewertung)}
      <Teileliste zustand={zustand} art={art} pruefungen={bewertung.pruefungen} zusatz={zusatz} />
      <aside>
        <Pruefungen pruefungen={bewertung.pruefungen} art={art} planeRest={art === 'plan' && setup.antworten ? zustand.planeRest : null} />
        {hatPc(setup) && <Fps ergebnisse={bewertung.fps} gaming={setup.gaming} onChange={(g) => zustand.aendere(art, setzeGaming(setup, g))} />}
        {!hatPc(setup) && setup.gaming && setup.positionen.some((p) => p.kategorie === 'laptop') && <LaptopFps />}
        {rand?.(bewertung)}
      </aside>
      {teilt && <TeilenFenster setup={setup} onZu={() => setzeTeilt(false)} />}
    </div>
  )
}

export const hatPc = (setup: Setup) => setup.positionen.some((p) => p.kategorie === 'cpu' || p.kategorie === 'grafikkarte')
