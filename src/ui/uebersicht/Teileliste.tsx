import { useId, useState, type ReactNode } from 'react'
import { auffaellig } from '../../katalog'
import { kurzdaten } from '../../logik/auswahl'
import { entferne, fehlt, fixiere, folgtBestand, setzeMenge, setzePreis, setzePrivat, setzeStatus } from '../../logik/bauen'
import { OPENDB, ausDatenbank } from '../../logik/datenbank'
import { produktVon } from '../../logik/empfehlung'
import { istGekauft, kostenVon } from '../../logik/kauf'
import type { Pruefung, Regel } from '../../logik/kompatibilitaet'
import { KATEGORIE_NAMEN, MEHRFACH, euro, festeEinheiten, type Kategorie, type Position, type Produkt } from '../../logik/modell'
import { preissuche, preisVeraltet } from '../../logik/preise'
import { Begriff } from '../Begriff'
import { BetragFeld } from '../BetragFeld'
import { datum, heute, platzName, titelVon } from '../format'
import { gruppen, nummern } from '../gruppen'
import { waehlen } from '../route'
import { gezeigt, leererPlatz, mitMaus, mitTasten, useIstGezeigt } from '../zeiger'
import { welt, type Art, type Zustand } from '../zustand'
import { Kaufdaten, Status, kaufInKurz } from './Kaufdaten'
import { Hinweis } from './Pruefungen'

/** Diese Regeln sprechen über ein Teil, das nicht da ist. Der Satz gehört auf dessen leeren Platz. */
const AM_LEEREN_PLATZ: Partial<Record<Kategorie, Regel>> = { kuehler: 'kuehlung', grafikkarte: 'bildausgabe' }

type Props = { zustand: Zustand; art: Art; pruefungen: Pruefung[]; zusatz?: (position: Position, produkt: Produkt) => ReactNode }

/** Alle Plätze auf einen Blick, besetzt oder leer. Jeder lässt sich direkt wählen, tauschen und leeren. */
export function Teileliste({ zustand, art, pruefungen, zusatz }: Props) {
  const setup = zustand[art]
  const basis = art === 'bestand' ? 'jetzt' : ''
  const unentbehrlich = fehlt(setup)
  const nr = nummern(setup)
  const wahl = (k: Kategorie) => `${KATEGORIE_NAMEN[k]} ${art === 'plan' ? 'auswählen' : 'eintragen'}`

  return (
    <div className="teile">
      {gruppen(setup).map(({ name, zeilen, weitere }, gruppe) => (
        <section key={gruppe}>
          <h2>{name}</h2>
          {zeilen.length > 0 && <ol>
            {zeilen.map((k) => {
              const hier = setup.positionen.filter((p) => p.kategorie === k)
              const regel = hier.length === 0 && pruefungen.find((p) => p.regel === AM_LEEREN_PLATZ[k])
              if (hier.length === 0) {
                return (
                  <LeereZeile key={k} kategorie={k} href={waehlen(basis, k)} wahl={wahl(k)} knopf={art === 'plan' ? 'Auswählen' : 'Eintragen'}>
                    {regel && (regel.ergebnis === 'ok' ? <p className="leise">{regel.erklaerung}</p> : <Hinweis pruefung={regel} />)}
                    {unentbehrlich.includes(k) && <p className="leise">{k === 'festplatte' ? 'Fehlt noch, ohne Festplatte kann das NAS nichts speichern.' : 'Fehlt noch, ohne läuft der PC nicht.'}</p>}
                  </LeereZeile>
                )
              }
              return hier.map((position, i) => (
                <Zeile
                  key={`${position.id} ${produktVon(position, welt)?.id}`}
                  zustand={zustand} art={art} position={position} nr={nr.get(position.id)!} zusatz={zusatz} letzte={i === hier.length - 1}
                  hinweise={pruefungen.filter((p) => p.ergebnis !== 'ok' && p.betrifft[0] === k && !Object.entries(AM_LEEREN_PLATZ).some(([kat, r]) => r === p.regel && !setup.positionen.some((x) => x.kategorie === kat)))}
                />
              ))
            })}
          </ol>}
          {weitere.length > 0 && (
            <div className="weitere">
              {weitere.map((k) => <a key={k} className="knopf klein" data-platz={leererPlatz(k)} href={waehlen(basis, k)} aria-label={wahl(k)}><span aria-hidden="true">+</span>{KATEGORIE_NAMEN[k]}</a>)}
            </div>
          )}
        </section>
      ))}
    </div>
  )
}

/** Zeile und Zeichnung zeigen aufeinander. */
function useZeigen(id: string) {
  const hier = useIstGezeigt(id)
  const zeige = () => gezeigt.setze(id)
  const weg = () => gezeigt.setze(null)
  return { hier, griffe: { onPointerMove: mitMaus(zeige), onPointerLeave: mitMaus(weg), onFocus: mitTasten(zeige), onBlur: weg } }
}

function LeereZeile({ kategorie, href, wahl, knopf, children }: { kategorie: Kategorie; href: string; wahl: string; knopf: string; children: ReactNode }) {
  const { hier, griffe } = useZeigen(leererPlatz(kategorie))
  return (
    <li className={hier ? 'frei gezeigt' : 'frei'} data-platz={leererPlatz(kategorie)} tabIndex={-1} {...griffe}>
      <a className="nr" href={href} aria-hidden="true" tabIndex={-1}>+</a>
      <div>
        <p className="art"><Begriff name={kategorie} /></p>
        {children}
      </div>
      <a className="knopf klein" href={href} aria-label={wahl}>{knopf}</a>
    </li>
  )
}

function Zeile({ zustand, art, position, nr, hinweise, letzte, zusatz }: {
  zustand: Zustand; art: Art; position: Position; nr: number; hinweise: Pruefung[]; letzte: boolean; zusatz: Props['zusatz']
}) {
  const setup = zustand[art]
  const basis = art === 'bestand' ? 'jetzt' : ''
  const produkt = produktVon(position, welt)
  const name = platzName(position, setup)
  const text = position.begruendung ?? (produkt && kurzdaten(produkt))
  const mehrfach = MEHRFACH.includes(position.kategorie)
  const neu = zustand.meldung?.geaendert?.includes(position.id)
  const nachbar = setup.positionen.find((p) => p.kategorie === position.kategorie && p !== position)
  const menge = (m: number) => zustand.aendere(art, setzeMenge(setup, position.id, m, welt))
  // Teile aus dem jetzigen Setup ändert man dort, nicht im Plan.
  const eigen = art === 'bestand' || !folgtBestand(position)
  const [offen, setzeOffen] = useState(false)
  const id = useId()
  const { hier, griffe } = useZeigen(position.id)
  function wechsle(status: Position['status']) {
    zustand.aendere(art, setzeStatus(setup, position.id, status, welt))
    setzeOffen(status === 'bestellt' || status === 'gekauft')
  }

  return (
    <li
      data-platz={position.id} tabIndex={-1} className={[neu && 'neu', hier && 'gezeigt'].filter(Boolean).join(' ') || undefined}
      {...griffe}
    >
      <span className="nr" aria-hidden="true">{nr}</span>
      <div>
        <p className="art"><Begriff name={position.kategorie}>{name}</Begriff></p>
        <h3>{position.menge > 1 && `${position.menge} × `}{produkt ? titelVon(produkt) : 'Dieses Teil ist nicht mehr im Katalog'}</h3>
        {text && <p>{festeEinheiten(text)}</p>}
        {hinweise.map((p) => <Hinweis key={p.regel} pruefung={p} />)}
        {produkt && ausDatenbank(produkt) && <p className="leise">Ungeprüfte Angaben aus <a href={OPENDB.url} target="_blank" rel="noreferrer">{OPENDB.name}</a></p>}
        {art === 'plan' && position.status === 'will' && produkt?.preis && <Shop produkt={produkt} />}
        {art === 'plan' && position.status === 'will' && position.teil.art === 'eigen' && produkt && (
          <div className="teilwert">
            <BetragFeld label={position.menge > 1 ? 'Preis pro Stück' : 'Preis'} wert={produkt.preis?.cent ?? null} onChange={(cent) => zustand.aendere('plan', setzePreis(setup, position.id, cent, heute(), welt))} />
            <p className="leise">Nachschauen bei <a href={preissuche(produkt)} target="_blank" rel="noreferrer">Geizhals</a></p>
          </div>
        )}
        {produkt && zusatz?.(position, produkt)}
        {eigen && !offen && kaufInKurz(position) && <p className="leise">{kaufInKurz(position)}</p>}
        <div className="handgriffe">
          {eigen && art === 'plan' && <Status name={name} status={position.status} onChange={wechsle} />}
          <a href={waehlen(basis, position.kategorie, position.id)} aria-label={`${name} ${art === 'plan' ? 'tauschen' : 'ändern'}`}>{art === 'plan' ? 'Tauschen' : 'Ändern'}</a>
          <button
            type="button" className="schlicht" aria-label={`${name} entfernen`}
            onClick={() => zustand.aendere(art, entferne(setup, position.id, welt), { text: `${name} entfernt.`, fokus: nachbar?.id ?? leererPlatz(position.kategorie) })}
          >Entfernen</button>
          {art === 'plan' && setup.antworten && position.status === 'will' && (
            <button
              type="button" className="schlicht" aria-pressed={position.fixiert} aria-label={`${name} ${position.fixiert ? 'festgelegt' : 'festlegen'}`}
              onClick={() => zustand.aendere(art, fixiere(setup, position.id, !position.fixiert, welt))}
            >{position.fixiert ? 'Festgelegt' : 'Festlegen'}</button>
          )}
          {eigen && (
            <button type="button" className="schlicht klappe" aria-expanded={offen} aria-controls={offen ? id : undefined} aria-label={`${position.status === 'will' ? 'Notiz' : 'Kaufdaten'} ${name}`} onClick={() => setzeOffen(!offen)}>
              {position.status === 'will' ? 'Notiz' : 'Kaufdaten'}
            </button>
          )}
          {mehrfach && (
            <span className="menge" role="group" aria-label={`Anzahl ${name}`}>
              <button type="button" disabled={position.menge === 1} aria-label="Eins weniger" onClick={() => menge(position.menge - 1)}>−</button>
              <span aria-live="polite">{position.menge}</span>
              <button type="button" aria-label="Eins mehr" onClick={() => menge(position.menge + 1)}>+</button>
            </span>
          )}
          {mehrfach && letzte && <a href={waehlen(basis, position.kategorie)} aria-label={`${KATEGORIE_NAMEN[position.kategorie]}: Anderes dazu`}>Anderes dazu</a>}
        </div>
        {offen && <Kaufdaten id={id} name={name} position={position} onChange={(neu) => zustand.aendere(art, setzePrivat(setup, position.id, neu))} />}
      </div>
      {art === 'plan' && <Betrag position={position} produkt={produkt} />}
    </li>
  )
}

export function Shop({ produkt: { id, preis }, fremd = false }: { produkt: Produkt; fremd?: boolean }) {
  if (!preis) return null
  const neuerPreis = auffaellig.get(id)
  return (
    <>
      <p className="leise">
        {preis.url ? <a href={preis.url} target="_blank" rel="noreferrer">Bei {preis.haendler ?? 'deinem Shop'} ansehen</a> : fremd ? 'Preis selbst eingetragen' : 'Dein eingetragener Preis'}, {preis.url ? 'Preis vom' : 'vom'} {datum(preis.datum)}
      </p>
      {preis.lieferbar === false && <p className="meldung warnung">War zuletzt nicht lieferbar.</p>}
      {neuerPreis !== undefined && neuerPreis !== preis.cent && <p className="meldung warnung">Im Shop steht gerade ein ganz anderer Preis: {euro(neuerPreis)}. Wir übernehmen ihn, wenn er morgen noch gilt. Schau vor dem Kauf im Shop nach.</p>}
      {preisVeraltet(preis, heute()) && <p className="meldung warnung">Der Preis ist älter als 30 Tage. Schau vor dem Kauf im Shop nach.</p>}
    </>
  )
}

export function Betrag({ position, produkt }: { position: Position; produkt: Produkt | null }) {
  if (position.status === 'habe') return <p className="betrag">vorhanden</p>
  const cent = produkt && kostenVon(position, produkt)
  const bezahlt = istGekauft(position) && typeof position.privat?.bezahltCent === 'number'
  return (
    <p className="betrag">
      {cent === null ? 'ohne Preis' : euro(cent)}
      {bezahlt ? <small>bezahlt</small> : position.menge > 1 && produkt?.preis && <small>{euro(produkt.preis.cent)} pro Stück</small>}
    </p>
  )
}
