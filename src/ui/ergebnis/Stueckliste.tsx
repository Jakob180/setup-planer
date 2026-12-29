import type { Ref } from 'react'
import { produktVon } from '../../logik/empfehlung'
import type { Pruefung } from '../../logik/kompatibilitaet'
import { KATEGORIE_NAMEN, euro, festeEinheiten, type Setup } from '../../logik/modell'
import { preisVeraltet } from '../../logik/preise'
import { Begriff } from '../Begriff'
import { datum, heute, titelVon } from '../format'
import { welt } from '../zustand'

type Props = { ref: Ref<HTMLOListElement>; setup: Setup; pruefungen: Pruefung[]; geaendert: string[] }

export function Stueckliste({ ref, setup, pruefungen, geaendert }: Props) {
  return (
    <section className="stueckliste">
      <h2>Stückliste</h2>
      <ol ref={ref}>
        {setup.positionen.map((position, i) => {
          const produkt = produktVon(position, welt)
          const name = position.id === 'monitor-neben' ? 'Zweiter Monitor' : KATEGORIE_NAMEN[position.kategorie]
          const preis = produkt?.preis
          const auffaellig = pruefungen.filter((p) => p.ergebnis !== 'ok' && p.betrifft[0] === position.kategorie)
          return (
            <li key={`${position.id} ${produkt?.id}`} data-nr={i + 1} tabIndex={-1} className={geaendert.includes(position.id) ? 'neu' : undefined}>
              <span className="nr" aria-hidden="true">{i + 1}</span>
              <div>
                <p className="art"><Begriff name={position.kategorie}>{name}</Begriff></p>
                <h3>{position.menge > 1 && `${position.menge} × `}{produkt ? titelVon(produkt) : 'Dieses Teil ist nicht mehr im Katalog'}</h3>
                {position.begruendung && <p>{festeEinheiten(position.begruendung)}</p>}
                {auffaellig.map((p) => <p key={p.regel} className={`meldung ${p.ergebnis}`}>{festeEinheiten(p.erklaerung)}</p>)}
                {position.status !== 'habe' && preis && (
                  <p className="leise">
                    <a href={preis.url} target="_blank" rel="noreferrer">Bei {preis.haendler} ansehen</a>, Preis vom {datum(preis.datum)}
                  </p>
                )}
                {preis && position.status !== 'habe' && preisVeraltet(preis, heute()) && <p className="meldung warnung">Der Preis ist älter als 30 Tage. Schau vor dem Kauf im Shop nach.</p>}
              </div>
              <p className="betrag">
                {position.status === 'habe' ? 'vorhanden' : preis ? euro(preis.cent * position.menge) : 'Preis unbekannt'}
                {position.menge > 1 && preis && <small>{euro(preis.cent)} pro Stück</small>}
              </p>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
