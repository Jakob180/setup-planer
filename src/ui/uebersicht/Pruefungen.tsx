import type { Ergebnis, Pruefung } from '../../logik/kompatibilitaet'
import { festeEinheiten } from '../../logik/modell'
import type { Art } from '../zustand'

const NAMEN: Record<Ergebnis, string> = { fehler: 'Fehler', warnung: 'Warnung', 'nicht-pruefbar': 'Nicht prüfbar', ok: 'Passt' }
const REIHENFOLGE: Ergebnis[] = ['fehler', 'warnung', 'nicht-pruefbar', 'ok']

const ID = 'pruefungen'

/** Steht ganz oben, weil die Prüfungen am Handy erst nach allen Teilen kommen. */
export function Stoerung({ pruefungen }: { pruefungen: Pruefung[] }) {
  const [fehler, warnungen] = (['fehler', 'warnung'] as const).map((e) => pruefungen.filter((p) => p.ergebnis === e).length) as [number, number]
  if (fehler + warnungen === 0) return null
  const teile = [fehler && `${fehler} Fehler`, warnungen && (warnungen === 1 ? '1 Warnung' : `${warnungen} Warnungen`)].filter(Boolean)
  return <button type="button" className={`meldung ${fehler ? 'fehler' : 'warnung'}`} onClick={() => document.getElementById(ID)?.focus()}>{teile.join(' und ')} ansehen</button>
}

/** Ein Hinweis direkt beim Teil. Fehlende Angaben stehen leise da, sonst übertönen sie echte Warnungen. */
export function Hinweis({ pruefung: { ergebnis, erklaerung } }: { pruefung: Pruefung }) {
  return <p className={ergebnis === 'nicht-pruefbar' ? 'leise' : `meldung ${ergebnis}`}>{festeEinheiten(erklaerung)}</p>
}

export function Pruefungen({ pruefungen, art, planeRest }: { pruefungen: Pruefung[]; art: Art; planeRest: (() => void) | null }) {
  if (pruefungen.length === 0) return null
  const offen = pruefungen.filter((p) => p.ergebnis !== 'ok').toSorted((a, b) => REIHENFOLGE.indexOf(a.ergebnis) - REIHENFOLGE.indexOf(b.ergebnis))
  const gut = pruefungen.filter((p) => p.ergebnis === 'ok')
  return (
    <section>
      <h2 id={ID} tabIndex={-1}>Passt alles zusammen?</h2>
      <p>{offen.length > 0 ? `${gut.length} von ${pruefungen.length} Prüfungen sind in Ordnung.` : gut.length === 1 ? 'Bisher ja, eine Prüfung ist in Ordnung.' : `Ja. Alle ${gut.length} Prüfungen sind in Ordnung.`}</p>
      {offen.map((p) => <p key={p.regel} className={`meldung ${p.ergebnis}`}><strong>{NAMEN[p.ergebnis]}:</strong> {festeEinheiten(p.erklaerung.replace(/^Nicht prüfbar: /, ''))}</p>)}
      {art === 'plan' && offen.some((p) => p.ergebnis === 'nicht-pruefbar') && <p className="leise">Schau bei allem, was wir nicht prüfen können, vor dem Kauf beim Hersteller nach.</p>}
      {planeRest && offen.some((p) => p.ergebnis === 'fehler') && (
        <>
          <p><button type="button" onClick={planeRest}>Rest passend neu planen</button></p>
          <p className="leise">Festgelegte Teile bleiben dabei stehen.</p>
        </>
      )}
      <details hidden={gut.length === 0}>
        <summary>Was geprüft wurde</summary>
        <ul className="geprueft">{gut.map((p) => <li key={p.regel}>{festeEinheiten(p.erklaerung)}</li>)}</ul>
      </details>
    </section>
  )
}
