import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { kurzdaten } from '../../logik/auswahl'
import { ausKauf, bearbeite, ersetztes, setze, uebernimm } from '../../logik/bauen'
import { ausDatenbank } from '../../logik/datenbank'
import { produktVon } from '../../logik/empfehlung'
import { KATEGORIE_NAMEN, festeEinheiten, type Kategorie, type Position, type Produkt, type Setup } from '../../logik/modell'
import { titelVon } from '../format'
import { schliesseAuswahl } from '../route'
import { mitMaus, mitTasten, vorschau } from '../zeiger'
import { welt, type Zustand } from '../zustand'
import { EigenesTeil } from './EigenesTeil'
import { Suchliste } from './Suchliste'

type Props = { zustand: Zustand; basis: string[]; kategorie: Kategorie; platz: string | undefined }

/** Fenster zum Aussuchen eines Teils. Liegt über der Seite, damit man seinen Platz nicht verliert. */
export function Auswahl({ zustand, basis, kategorie, platz: gewuenscht }: Props) {
  // Nur auf der Übersicht geht es um den Plan. "Jetziges Setup" und der Assistent fragen nach dem, was schon da ist.
  const art = basis.length === 0 || basis[0] === 'ergebnis' ? 'plan' : 'bestand'
  const setup = zustand[art]
  const position = ersetztes(setup, kategorie, gewuenscht)
  const platz = position?.id
  const produkt = position && produktVon(position, welt)
  const selbstEingetragen = position?.teil.art === 'eigen' ? position.teil.produkt : null
  const [weg, setzeWeg] = useState<'suche' | 'eigen'>(selbstEingetragen && !ausDatenbank(selbstEingetragen) ? 'eigen' : 'suche')
  const fenster = useRef<HTMLDialogElement>(null)
  const umschalter = useRef<HTMLFieldSetElement>(null)
  const abgebaut = useRef(false)
  const zu = () => fenster.current?.close()

  useLayoutEffect(() => {
    const d = fenster.current!
    abgebaut.current = false
    d.showModal()
    return () => {
      abgebaut.current = true
      d.close()
    }
  }, [])

  /** Wo das neue Teil gelandet ist */
  function platzIn(neu: Setup): string {
    const da = new Set(setup.positionen.map((p) => p.id))
    return neu.positionen.find((p) => !da.has(p.id))?.id ?? platz ?? kategorie
  }

  // Kurz warten: Wer nur drüberfährt, löst nichts aus, und zwischen zwei Zeilen springt das Bild nicht zurück.
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)
  const auf = useRef<string | null>(null)
  function zeige(wen: string | null, mach?: () => Setup) {
    if (wen === auf.current) return
    auf.current = wen
    clearTimeout(uhr.current)
    uhr.current = setTimeout(() => {
      const neu = mach?.()
      vorschau.setze(neu ? { zu: setup, setup: neu, platz: platzIn(neu) } : null)
    }, mach ? 60 : 160)
  }
  useEffect(() => () => {
    clearTimeout(uhr.current)
    vorschau.setze(null)
  }, [])
  /** Zeigt auf der Bühne, wie es mit diesem Teil aussähe. */
  const schau = (wen: string, mach: () => Setup) => ({ onPointerMove: mitMaus(() => zeige(wen, mach)), onPointerLeave: mitMaus(() => zeige(null)), onFocus: mitTasten(() => zeige(wen, mach)), onBlur: () => zeige(null) })

  function fertig(neu: Setup, name: string) {
    // Zuerst schließen: Solange das Fenster offen ist, lässt es den Fokus nicht auf die Liste.
    zu()
    const id = platzIn(neu)
    zustand.aendere(art, neu, { text: position ? `${name} statt ${produkt ? titelVon(produkt) : 'des alten Teils'}.` : `${name} ist dabei.`, geaendert: [id], fokus: id })
    // Wer im Assistenten ein Teil einträgt, will es auch weiterverwenden.
    if (basis[0] === 'assistent') zustand.aendereEntwurf({ vorhanden: [...zustand.entwurf.vorhanden, id] })
  }
  const status = art === 'bestand' ? 'habe' as const : 'will' as const
  const mitTeil = (teil: Position['teil']) => setze(setup, { kategorie, teil, statt: platz, status }, welt)
  const alsTeil = (p: Produkt): Position['teil'] => (ausDatenbank(p) ? { art: 'eigen', produkt: p } : { art: 'katalog', produktId: p.id })
  const eigenes = (p: Produkt) => (selbstEingetragen && platz
    ? fertig(bearbeite(setup, platz, p, welt), titelVon(p))
    : fertig(mitTeil({ art: 'eigen', produkt: p }), titelVon(p)))

  function selbstEintragen() {
    setzeWeg('eigen')
    // Der Knopf verschwindet mit der Liste, deshalb geht der Fokus auf den Umschalter.
    umschalter.current?.querySelector<HTMLElement>('input[value="eigen"]')?.focus()
  }

  const vorhandene = art === 'plan' ? zustand.bestand.positionen.filter((p) => p.kategorie === kategorie && `habe-${p.id}` !== platz) : []
  const gekaufte = art === 'bestand'
    ? zustand.sammlung.plaene.flatMap((plan) => plan.positionen.filter((p) => p.kategorie === kategorie && p.status === 'gekauft').map((p) => ({ p, plan })))
    : []
  const name = KATEGORIE_NAMEN[kategorie]
  return (
    <dialog
      ref={fenster} className="auswahl" aria-labelledby="auswahl-titel"
      // Kommt auch bei Escape. Hat die Zurück-Taste das Fenster geschlossen, stimmt die Adresse schon.
      onClose={(e) => { if (!e.currentTarget.open && !abgebaut.current) schliesseAuswahl(basis) }}
      onClick={(e) => e.target === e.currentTarget && zu()}
    >
      <div className="innen">
        <div className="auswahl-kopf">
          <h2 id="auswahl-titel">{name}{art === 'plan' ? (position ? ' tauschen' : ' auswählen') : position ? ' ändern' : ' eintragen'}</h2>
          <button type="button" onClick={zu}>Schließen</button>
        </div>
        {produkt && <p>Jetzt: <strong>{titelVon(produkt)}</strong></p>}

        {vorhandene.length > 0 && (
          <section>
            <h3>Aus deinem jetzigen Setup</h3>
            <ul className="kandidaten">
              {vorhandene.map((p) => {
                const teil = produktVon(p, welt)
                return teil && (
                  <li key={p.id} {...schau(p.id, () => uebernimm(setup, p, welt, platz))}>
                    <div><h4>{titelVon(teil)}</h4><p className="leise">{festeEinheiten(kurzdaten(teil))}</p></div>
                    <button type="button" onClick={() => fertig(uebernimm(setup, p, welt, platz), titelVon(teil))} aria-label={`${titelVon(teil)} weiterverwenden`}>Weiterverwenden</button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {gekaufte.length > 0 && (
          <section>
            <h3>In deinen Plänen gekauft</h3>
            <ul className="kandidaten">
              {gekaufte.map(({ p, plan }) => {
                const teil = produktVon(p, welt)
                return teil && (
                  <li key={`${plan.id} ${p.id}`} {...schau(`${plan.id} ${p.id}`, () => ausKauf(setup, p, welt, platz))}>
                    <div><h4>{p.menge > 1 && `${p.menge} × `}{titelVon(teil)}</h4><p className="leise">Aus „{plan.name}“, Kaufdaten und Notiz kommen mit.</p></div>
                    <button type="button" onClick={() => fertig(ausKauf(setup, p, welt, platz), titelVon(teil))} aria-label={`${titelVon(teil)} übernehmen`}>Übernehmen</button>
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        <fieldset ref={umschalter} className="umschalter">
          <legend className="nur-vorlesen">Woher kommt das Teil?</legend>
          <label><input type="radio" name="weg" value="suche" checked={weg === 'suche'} onChange={() => setzeWeg('suche')} /><span>Teil suchen</span></label>
          <label><input type="radio" name="weg" value="eigen" checked={weg === 'eigen'} onChange={() => setzeWeg('eigen')} /><span>{selbstEingetragen ? 'Angaben bearbeiten' : 'Selbst eintragen'}</span></label>
        </fieldset>
        {weg === 'suche'
          ? <Suchliste setup={setup} kategorie={kategorie} platz={platz} art={art} onSelbst={selbstEintragen} onWahl={(p) => fertig(mitTeil(alsTeil(p)), titelVon(p))} schau={(p) => schau(p.id, () => mitTeil(alsTeil(p)))} />
          : <EigenesTeil kategorie={kategorie} mitPreis={art === 'plan'} vorher={selbstEingetragen} onFertig={eigenes} />}
      </div>
    </dialog>
  )
}
