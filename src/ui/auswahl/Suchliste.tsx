import { useDeferredValue, useEffect, useMemo, useState, type HTMLAttributes } from 'react'
import { hatTeileliste, ladeTeile } from '../../datenbank'
import { filtere, kandidaten, kurzdaten, leererFilter, merkmale, sortierungen, type Filter, type Kandidat, type Sortierung } from '../../logik/auswahl'
import { OPENDB, ausDatenbank } from '../../logik/datenbank'
import { euro, festeEinheiten, zahl, type Kategorie, type Produkt, type Setup } from '../../logik/modell'
import { BetragFeld } from '../BetragFeld'
import { titelVon } from '../format'
import { Hinweis } from '../uebersicht/Pruefungen'
import { welt, type Art } from '../zustand'

const SORTIERT: Record<Sortierung, string> = { 'preis-auf': 'Preis, günstig zuerst', 'preis-ab': 'Preis, teuer zuerst', leistung: 'Leistung', name: 'Name' }

/** Steht im leeren Suchfeld und zeigt, was man eintippen kann */
const BEISPIEL: Record<Kategorie, string> = {
  cpu: 'i5-12400F', kuehler: 'Dark Rock 4', mainboard: 'B550 Tomahawk', ram: '32 GB DDR5', grafikkarte: 'RTX 3060', ssd: 'Kingston NV2', netzteil: '750 W Gold',
  gehaeuse: 'Corsair 4000D', monitor: 'AOC 24G2', tastatur: 'Logitech G915', maus: 'G502 Hero', headset: 'Arctis 7', betriebssystem: 'Windows 11',
  laptop: 'Vivobook S16', nas: 'QNAP', festplatte: 'IronWolf 4 TB', lautsprecher: 'Logitech Z407', mikrofon: 'HyperX QuadCast', webcam: 'Logitech C920', tisch: 'IKEA 140',
  stuhl: 'MARKUS', licht: 'ScreenBar', netzwerk: 'Switch', tasche: 'Rucksack', kabel: 'HDMI', zubehoer: 'Mauspad',
}
/** So viele Treffer zeigen wir auf einmal. Alle auf einmal wären bei manchen Kategorien über 4.000. */
const SEITE = 30

function useDatenbank(kategorie: Kategorie) {
  const [teile, setzeTeile] = useState<Produkt[]>([])
  const [stand, setzeStand] = useState<'laedt' | 'da' | 'fehler'>('laedt')
  const [versuch, setzeVersuch] = useState(0)
  useEffect(() => {
    let aktuell = true
    setzeStand('laedt')
    ladeTeile(kategorie).then(
      (t) => { if (aktuell) { setzeTeile(t); setzeStand('da') } },
      () => { if (aktuell) setzeStand('fehler') },
    )
    return () => { aktuell = false }
  }, [kategorie, versuch])
  return { teile, stand, nochmal: () => setzeVersuch((v) => v + 1) }
}

/** Was eine Zeile braucht, damit ihr Teil schon beim Hinzeigen auf der Bühne erscheint */
type Schau = (p: Produkt) => HTMLAttributes<HTMLLIElement>

/** Sucht im geprüften Katalog und in der großen Datenbank zugleich. */
export function Suchliste({ setup, kategorie, platz, art, onWahl, onSelbst, schau }: {
  setup: Setup; kategorie: Kategorie; platz: string | undefined; art: Art; onWahl: (p: Produkt) => void; onSelbst: () => void; schau: Schau
}) {
  // Was schon am Tisch steht, sucht man nicht danach aus, ob es passt.
  const [filter, setzeFilter] = useState<Filter>({ ...leererFilter, nurPassendes: art === 'plan' })
  const [anzahl, setzeAnzahl] = useState(SEITE)
  const { teile, stand, nochmal } = useDatenbank(kategorie)
  const alle = useMemo(() => kandidaten(setup, welt, kategorie, platz, teile), [setup, kategorie, platz, teile])
  // Das Suchfeld bleibt beim Tippen flüssig, die Liste zieht nach.
  const gefiltert = useDeferredValue(filter)
  const liste = useMemo(() => filtere(alle, gefiltert), [alle, gefiltert])
  const unpassend = useMemo(() => (gefiltert.nurPassendes ? filtere(alle, { ...gefiltert, nurPassendes: false }).length - liste.length : 0), [alle, gefiltert, liste])
  const auswahlfelder = useMemo(() => merkmale(alle), [alle])
  function setze(neu: Partial<Filter>) {
    setzeFilter((f) => ({ ...f, ...neu }))
    setzeAnzahl(SEITE)
  }
  const aktiv = Object.keys(filter.merkmale).length + (filter.hoechstCent === null ? 0 : 1)

  function setzeMerkmal(feld: string, wert: string | null) {
    const rest = Object.entries(filter.merkmale).filter(([f]) => f !== feld)
    setze({ merkmale: Object.fromEntries(wert === null ? rest : [...rest, [feld, wert]]) })
  }

  return (
    <>
      <div className="filter">
        <label className="feld"><span>Suchen</span>
          <input type="search" autoComplete="off" placeholder={`zum Beispiel ${BEISPIEL[kategorie]}`} value={filter.suche} onChange={(e) => setze({ suche: e.target.value })} />
        </label>
        {art === 'plan' && (
          <label className="feld"><span>Sortieren</span>
            <select value={filter.sortierung} onChange={(e) => setze({ sortierung: e.target.value as Sortierung })}>
              {sortierungen(alle).map((s) => <option key={s} value={s}>{SORTIERT[s]}</option>)}
            </select>
          </label>
        )}
      </div>
      <label className="haken"><input type="checkbox" checked={filter.nurPassendes} onChange={(e) => setze({ nurPassendes: e.target.checked })} />Nur zeigen, was zu den anderen Teilen passt</label>
      <details>
        <summary>Filter{aktiv > 0 && ` (${aktiv} aktiv)`}</summary>
        <div className="filter">
          {auswahlfelder.map((m) => (
            <label key={m.feld} className="feld"><span>{m.name}</span>
              <select value={m.feld in filter.merkmale ? `=${filter.merkmale[m.feld]}` : ''} onChange={(e) => setzeMerkmal(m.feld, e.target.value === '' ? null : e.target.value.slice(1))}>
                <option value="">Alle</option>
                {m.werte.map((w) => <option key={w.wert} value={`=${w.wert}`}>{w.text} ({w.anzahl})</option>)}
              </select>
            </label>
          ))}
          {art === 'plan' && <BetragFeld label="Höchstens" platzhalter="egal" wert={filter.hoechstCent} onChange={(hoechstCent) => setze({ hoechstCent })} />}
        </div>
        {aktiv > 0 && <p><button type="button" className="schlicht" onClick={() => setze({ merkmale: {}, hoechstCent: null })}>Filter zurücksetzen</button></p>}
      </details>

      <p role="status">
        {liste.length === 0 ? (stand === 'laedt' ? '' : 'Kein Teil gefunden.') : liste.length === 1 ? '1 Teil' : `${zahl(liste.length)} Teile`}
        {unpassend > 0 && `${liste.length === 0 ? ' ' : ', '}${unpassend === 1 ? '1 unpassendes ausgeblendet' : `${zahl(unpassend)} unpassende ausgeblendet`}${liste.length === 0 ? '.' : ''}`}
        {stand === 'laedt' && ' Weitere Teile werden geladen …'}
      </p>
      {stand === 'fehler' && (
        <div className="meldung warnung">
          <p>Die große Teileliste lässt sich gerade nicht laden. Du siehst nur unseren kleinen Katalog.</p>
          <p><button type="button" onClick={nochmal}>Nochmal versuchen</button></p>
        </div>
      )}
      {liste.length === 0 && unpassend > 0 && <p><button type="button" onClick={() => setze({ nurPassendes: false })}>Zeigen, was nicht passt und warum</button></p>}
      {liste.length > 0 && (
        <ul className="kandidaten">
          {liste.slice(0, anzahl).map((k) => <Zeile key={k.produkt.id} kandidat={k} vergleich={platz !== undefined} art={art} onWahl={onWahl} schau={schau} />)}
        </ul>
      )}
      {liste.length > anzahl && <p><button type="button" onClick={() => setzeAnzahl(anzahl + SEITE)}>Mehr zeigen</button></p>}
      <p className="leise">
        Nicht dabei? Probier weniger Wörter oder <button type="button" className="schlicht" onClick={onSelbst}>trag das Teil selbst ein</button>.
      </p>
      <p className="leise">
        {hatTeileliste(kategorie) ? <>Teile mit dem Vermerk „geprüft“ haben wir selbst nachgesehen. Alle anderen stammen aus der freien Datenbank <a href={OPENDB.url} target="_blank" rel="noreferrer">{OPENDB.name}</a> (<a href={OPENDB.lizenz} target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a>, bearbeitet).</>
          : 'Diese Teile haben wir selbst nachgesehen. Eine große Teileliste wie bei den PC-Teilen gibt es dafür nicht.'}
      </p>
    </>
  )
}

function Zeile({ kandidat: { produkt, urteil, hinweise, unterschiedCent, gewaehlt }, vergleich, art, onWahl, schau }: {
  kandidat: Kandidat; vergleich: boolean; art: Art; onWahl: (p: Produkt) => void; schau: Schau
}) {
  const name = titelVon(produkt)
  return (
    <li className={gewaehlt ? 'gewaehlt' : undefined} {...(!gewaehlt && schau(produkt))}>
      <div>
        <h3>{name}</h3>
        <p className="leise">{festeEinheiten([kurzdaten(produkt), !ausDatenbank(produkt) && 'geprüft'].filter(Boolean).join(', '))}</p>
        {hinweise.map((h) => <Hinweis key={h.regel} pruefung={h} />)}
        {art === 'plan' && produkt.preis?.lieferbar === false && <p className="meldung warnung">War zuletzt nicht lieferbar.</p>}
      </div>
      {art === 'plan' && (
        <p className="betrag">
          {produkt.preis ? euro(produkt.preis.cent) : 'ohne Preis'}
          {vergleich && !gewaehlt && unterschiedCent !== null && unterschiedCent !== 0 && <small>{euro(Math.abs(unterschiedCent))} {unterschiedCent > 0 ? 'mehr' : 'weniger'}</small>}
        </p>
      )}
      {gewaehlt
        ? <p className="leise">Hast du gerade gewählt</p>
        : <button type="button" className={urteil === 'fehler' ? undefined : 'haupt'} onClick={() => onWahl(produkt)} aria-label={`${name} ${urteil === 'fehler' ? 'trotzdem ' : ''}nehmen`}>{urteil === 'fehler' ? 'Trotzdem nehmen' : 'Nehmen'}</button>}
    </li>
  )
}
