import type { Ergebnis, Pruefung } from '../../logik/kompatibilitaet'
import { festeEinheiten } from '../../logik/modell'

const NAMEN: Record<Ergebnis, string> = { fehler: 'Fehler', warnung: 'Warnung', 'nicht-pruefbar': 'Nicht prüfbar', ok: 'Passt' }
const REIHENFOLGE: Ergebnis[] = ['fehler', 'warnung', 'nicht-pruefbar', 'ok']

export function Pruefungen({ pruefungen }: { pruefungen: Pruefung[] }) {
  if (pruefungen.length === 0) return null
  const offen = pruefungen.filter((p) => p.ergebnis !== 'ok').toSorted((a, b) => REIHENFOLGE.indexOf(a.ergebnis) - REIHENFOLGE.indexOf(b.ergebnis))
  const gut = pruefungen.filter((p) => p.ergebnis === 'ok')
  return (
    <section>
      <h2>Passt alles zusammen?</h2>
      <p>{offen.length === 0 ? `Ja. Alle ${gut.length} Prüfungen sind in Ordnung.` : `${gut.length} von ${pruefungen.length} Prüfungen sind in Ordnung.`}</p>
      {offen.map((p) => <p key={p.regel} className={`meldung ${p.ergebnis}`}><strong>{NAMEN[p.ergebnis]}:</strong> {festeEinheiten(p.erklaerung.replace(/^Nicht prüfbar: /, ''))}</p>)}
      <details>
        <summary>Was geprüft wurde</summary>
        <ul className="geprueft">{gut.map((p) => <li key={p.regel}>{festeEinheiten(p.erklaerung)}</li>)}</ul>
      </details>
    </section>
  )
}
