import { useMemo, useState } from 'react'
import { filtere, kandidaten, kurzdaten, leererFilter, merkmale, sortierungen, type Filter, type Kandidat, type Sortierung } from '../../logik/auswahl'
import { euro, festeEinheiten, type Kategorie, type Produkt, type Setup } from '../../logik/modell'
import { BetragFeld } from '../BetragFeld'
import { titelVon } from '../format'
import { welt, type Art } from '../zustand'

const SORTIERT: Record<Sortierung, string> = { 'preis-auf': 'Preis, günstig zuerst', 'preis-ab': 'Preis, teuer zuerst', leistung: 'Leistung', name: 'Name' }

export function Katalogliste({ setup, kategorie, platz, art, onWahl }: {
  setup: Setup; kategorie: Kategorie; platz: string | undefined; art: Art; onWahl: (p: Produkt) => void
}) {
  // Was schon am Tisch steht, sucht man nicht danach aus, ob es passt.
  const [filter, setzeFilter] = useState<Filter>({ ...leererFilter, nurPassendes: art === 'plan' })
  const alle = useMemo(() => kandidaten(setup, welt, kategorie, platz), [setup, kategorie, platz])
  const liste = useMemo(() => filtere(alle, filter), [alle, filter])
  const setze = (neu: Partial<Filter>) => setzeFilter((f) => ({ ...f, ...neu }))
  const unpassend = filter.nurPassendes ? filtere(alle, { ...filter, nurPassendes: false }).length - liste.length : 0
  const aktiv = Object.keys(filter.merkmale).length + (filter.hoechstCent === null ? 0 : 1)

  function setzeMerkmal(feld: string, wert: string | null) {
    const rest = Object.entries(filter.merkmale).filter(([f]) => f !== feld)
    setze({ merkmale: Object.fromEntries(wert === null ? rest : [...rest, [feld, wert]]) })
  }

  return (
    <>
      <div className="filter">
        <label className="feld"><span>Suchen</span>
          <input type="search" autoComplete="off" placeholder="Name oder Merkmal" value={filter.suche} onChange={(e) => setze({ suche: e.target.value })} />
        </label>
        <label className="feld"><span>Sortieren</span>
          <select value={filter.sortierung} onChange={(e) => setze({ sortierung: e.target.value as Sortierung })}>
            {sortierungen(alle).map((s) => <option key={s} value={s}>{SORTIERT[s]}</option>)}
          </select>
        </label>
      </div>
      <label className="haken"><input type="checkbox" checked={filter.nurPassendes} onChange={(e) => setze({ nurPassendes: e.target.checked })} />Nur zeigen, was zu den anderen Teilen passt</label>
      <details>
        <summary>Filter{aktiv > 0 && ` (${aktiv} aktiv)`}</summary>
        <div className="filter">
          {merkmale(alle).map((m) => (
            <label key={m.feld} className="feld"><span>{m.name}</span>
              <select value={m.feld in filter.merkmale ? `=${filter.merkmale[m.feld]}` : ''} onChange={(e) => setzeMerkmal(m.feld, e.target.value === '' ? null : e.target.value.slice(1))}>
                <option value="">Alle</option>
                {m.werte.map((w) => <option key={w.wert} value={`=${w.wert}`}>{w.text} ({w.anzahl})</option>)}
              </select>
            </label>
          ))}
          <BetragFeld label="Höchstens" platzhalter="egal" wert={filter.hoechstCent} onChange={(hoechstCent) => setze({ hoechstCent })} />
        </div>
        {aktiv > 0 && <p><button type="button" className="schlicht" onClick={() => setze({ merkmale: {}, hoechstCent: null })}>Filter zurücksetzen</button></p>}
      </details>

      <p role="status">
        {liste.length === 0 ? 'Kein Teil gefunden.' : liste.length === 1 ? '1 Teil' : `${liste.length} Teile`}
        {unpassend > 0 && `${liste.length === 0 ? ' ' : ', '}${unpassend === 1 ? '1 unpassendes ausgeblendet' : `${unpassend} unpassende ausgeblendet`}${liste.length === 0 ? '.' : ''}`}
      </p>
      {liste.length === 0 && unpassend > 0 && <p><button type="button" onClick={() => setze({ nurPassendes: false })}>Zeigen, was nicht passt und warum</button></p>}
      <ul className="kandidaten">
        {liste.map((k) => <Zeile key={k.produkt.id} kandidat={k} vergleich={platz !== undefined} art={art} onWahl={onWahl} />)}
      </ul>
      {alle.length > 0 && <p className="leise">Der Katalog ist noch klein. Fehlt dein Teil, trag es selbst ein.</p>}
    </>
  )
}

function Zeile({ kandidat: { produkt, urteil, hinweise, unterschiedCent, gewaehlt }, vergleich, art, onWahl }: {
  kandidat: Kandidat; vergleich: boolean; art: Art; onWahl: (p: Produkt) => void
}) {
  const name = titelVon(produkt)
  return (
    <li className={gewaehlt ? 'gewaehlt' : undefined}>
      <div>
        <h3>{name}</h3>
        <p className="leise">{festeEinheiten(kurzdaten(produkt))}</p>
        {hinweise.map((h) => <p key={h.regel} className={`meldung ${h.ergebnis}`}>{festeEinheiten(h.erklaerung)}</p>)}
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
