import { useEffect, useMemo, type ReactNode } from 'react'
import { geaendert } from '../../logik/bauen'
import { betrieb, lagesatz } from '../../logik/betrieb'
import { bewerte, produktVon, type Bewertung } from '../../logik/empfehlung'
import { KATEGORIEN, KATEGORIE_NAMEN, type Setup } from '../../logik/modell'
import { platzName, titelVon } from '../format'
import { nummern } from '../gruppen'
import { gezeigt, leererPlatz, useGezeigt, useVorschau } from '../zeiger'
import { spielname } from '../Schirm'
import { Zeichnung, type BeiWahl, type Position as Zeichenposition } from '../Zeichnung'
import { welt } from '../zustand'
import { Stoerung } from './Pruefungen'
import { Betrag } from './Teileliste'

export type Anblick = {
  /** Was gerade zu sehen ist: das Setup selbst oder eine Vorschau */
  setup: Setup
  bewertung: Bewertung
  /** Das echte Setup, solange eine Vorschau zu sehen ist */
  statt: Setup | null
}

/**
 * Hier sieht man, was eine Änderung bewirkt, noch bevor man sie macht. Am PC bleibt die Bühne beim Scrollen stehen.
 * Ohne `onWahl` nur zum Ansehen.
 */
export function Buehne({ setup, onWahl, mitPreis, zahlen }: { setup: Setup; onWahl?: BeiWahl; mitPreis: boolean; zahlen: (a: Anblick) => ReactNode }) {
  const vorschau = useVorschau(setup)
  const bild = vorschau?.setup ?? setup
  const bewertung = useMemo(() => bewerte(bild, welt), [bild])
  const lauf = useMemo(() => betrieb(bild, bewertung), [bild, bewertung])
  const anders = useMemo(() => new Set(bild === setup ? [] : geaendert(setup, bild)), [setup, bild])
  const zeigt = useGezeigt() ?? vorschau?.platz ?? null
  // Wer die Seite wechselt, während er auf etwas zeigt, soll es auf der nächsten nicht hervorgehoben finden.
  useEffect(() => () => gezeigt.setze(null), [])

  const satz = lagesatz(bild, lauf, bewertung.pruefungen)
  return (
    <section className="buehne" aria-label="Aufbau">
      {bild !== setup && <p className="vorschau" aria-hidden="true">Vorschau</p>}
      <Zeichnung positionen={zeichenpositionen(bild)} onWahl={onWahl} lauf={lauf} gezeigt={zeigt} anders={anders} />
      <div className="bildzeile">
        <Gezeigt setup={bild} id={zeigt} mitPreis={mitPreis} />
        <div className="lage">
          {satz && <p>{satz}</p>}
          <Stoerung pruefungen={bewertung.pruefungen} />
          {lauf.bild?.art === 'spiel' && <p className="fps-kurz" aria-hidden="true"><span>{spielname(lauf.bild.spiel)}</span>: geschätzt {lauf.bild.von} bis {lauf.bild.bis} FPS</p>}
        </div>
      </div>
      {zahlen({ setup: bild, bewertung, statt: bild === setup ? null : setup })}
    </section>
  )
}

/** Was das ist, worauf jemand zeigt. Steht genauso in der Liste, deshalb nur fürs Auge. */
function Gezeigt({ setup, id, mitPreis }: { setup: Setup; id: string | null; mitPreis: boolean }) {
  const position = setup.positionen.find((p) => p.id === id)
  const produkt = position && produktVon(position, welt)
  const leer = KATEGORIEN.find((k) => leererPlatz(k) === id)
  if (leer) return <div className="zeigt" aria-hidden="true"><span className="nr plus">+</span><p>{KATEGORIE_NAMEN[leer]} {mitPreis ? 'auswählen' : 'eintragen'}</p></div>
  if (!position || !produkt) return null
  return (
    <div className="zeigt" aria-hidden="true">
      <span className="nr">{nummern(setup).get(position.id)}</span>
      <p><span className="leise">{platzName(position, setup)}</span> {titelVon(produkt)}</p>
      {mitPreis && <Betrag position={position} produkt={produkt} />}
    </div>
  )
}

export function zeichenpositionen(setup: Setup): Zeichenposition[] {
  const nr = nummern(setup)
  return setup.positionen.flatMap((p) => {
    const produkt = produktVon(p, welt)
    return produkt ? [{ id: p.id, nr: nr.get(p.id)!, menge: p.menge, produkt }] : []
  })
}
