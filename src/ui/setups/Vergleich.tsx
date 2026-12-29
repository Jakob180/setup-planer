import { useMemo, useState, type CSSProperties } from 'react'
import { AUFLOESUNG_NAMEN, festeEinheiten, type Grafikstufe } from '../../logik/modell'
import { offenes } from '../../logik/setups'
import { HOECHSTENS, vergleiche, type Zeile } from '../../logik/vergleich'
import { Begriff } from '../Begriff'
import { hatPc } from '../uebersicht/Uebersicht'
import { welt, type Zustand } from '../zustand'

const STUFE: Record<Grafikstufe, string> = { niedrig: 'niedriger', mittel: 'mittlerer', hoch: 'hoher' }

/** Bis zu vier Setups nebeneinander, auch das, was schon am Tisch steht */
export function Vergleich({ zustand }: { zustand: Zustand }) {
  const { sammlung, bestand } = zustand
  const alle = [...sammlung.plaene, bestand].filter((s) => s.positionen.length > 0)
  const [ids, setzeIds] = useState(() => {
    const offen = offenes(sammlung)
    return [...alle.filter((s) => s === offen), ...alle.filter((s) => s !== offen)].slice(0, 2).map((s) => s.id)
  })
  const [nurAndere, setzeNurAndere] = useState(true)
  const gewaehlt = alle.filter((s) => ids.includes(s.id))
  const gaming = gewaehlt.find((s) => s.gaming)?.gaming ?? null
  const zeilen = useMemo(() => (gewaehlt.length > 1 ? vergleiche(gewaehlt, gaming, welt) : []), [gewaehlt, gaming])
  const sichtbar = nurAndere ? zeilen.filter((z) => !z.gleich) : zeilen
  const versteckt = zeilen.length - sichtbar.length

  if (alle.length < 2) {
    return (
      <section className="text">
        <h1 tabIndex={-1}>Setups vergleichen</h1>
        <p>Dafür brauchst du zwei Setups mit Teilen darin. Am schnellsten geht es, wenn du eines kopierst und in der Kopie etwas tauschst.</p>
        <p><a href="#/setups">Zu deinen Setups</a></p>
      </section>
    )
  }
  return (
    <div className="vergleich">
      <h1 tabIndex={-1}>Setups vergleichen</h1>
      {alle.length > 2 && (
        <fieldset className="umschalter">
          <legend>Welche?</legend>
          {alle.map((s) => (
            <label key={s.id}>
              <input
                type="checkbox" checked={ids.includes(s.id)} disabled={!ids.includes(s.id) && gewaehlt.length >= HOECHSTENS}
                onChange={(e) => setzeIds(e.target.checked ? [...ids, s.id] : ids.filter((id) => id !== s.id))}
              />
              <span>{s.name}</span>
            </label>
          ))}
        </fieldset>
      )}
      {gewaehlt.length < 2 ? <p role="status">Wähl mindestens zwei Setups aus.</p> : (
        <>
          <div>
            <label className="haken"><input type="checkbox" checked={nurAndere} onChange={(e) => setzeNurAndere(e.target.checked)} />Nur Unterschiede zeigen</label>
            <p className="leise" role="status">{sichtbar.length === 0 ? 'Die Setups sind gleich.' : versteckt > 0 && (versteckt === 1 ? 'Eine Zeile ist überall gleich und ausgeblendet.' : `${versteckt} Zeilen sind überall gleich und ausgeblendet.`)}</p>
          </div>
          {sichtbar.length > 0 && (
            <div className="tabelle" tabIndex={0} role="region" aria-label="Vergleich der Setups">
              <table style={{ '--spalten': gewaehlt.length } as CSSProperties}>
                <thead><tr>{gewaehlt.map((s) => <th key={s.id} scope="col">{s.name}</th>)}</tr></thead>
                {sichtbar.map((z) => <Gruppe key={z.id} zeile={z} spalten={gewaehlt.length} />)}
              </table>
            </div>
          )}
          {gaming
            ? sichtbar.some((z) => z.id.startsWith('fps')) && <p className="leise">Alle <Begriff name="fps">FPS</Begriff> sind Schätzungen, für jedes Setup mit denselben Einstellungen: {AUFLOESUNG_NAMEN[gaming.aufloesung]} mit {STUFE[gaming.grafik]} Grafikstufe. Markiert ist nur, was sicher schneller ist.</p>
            : gewaehlt.some(hatPc) && <p className="leise">Wähl in einem der Setups Spiele aus, dann vergleichen wir auch die FPS.</p>}
        </>
      )}
    </div>
  )
}

/** Der Name steht über den Werten statt daneben. So bleibt am Handy die ganze Breite für die Setups. */
function Gruppe({ zeile: { id, name, werte }, spalten }: { zeile: Zeile; spalten: number }) {
  return (
    <tbody>
      <tr><th colSpan={spalten} scope="rowgroup">{name}</th></tr>
      <tr>
        {werte.map((w, i) => (
          <td key={i} className={id === 'preis' || id.startsWith('fps') ? 'zahl' : undefined}>
            {w.zeilen.map((z, j) => <p key={j}>{festeEinheiten(z.text)}{z.zusatz && <small>{festeEinheiten(z.zusatz)}</small>}</p>)}
            {w.bester && <p className="bester">{id === 'preis' ? 'Am günstigsten' : 'Am schnellsten'}</p>}
          </td>
        ))}
      </tr>
    </tbody>
  )
}
