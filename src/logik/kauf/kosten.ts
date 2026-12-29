import type { Position, Produkt } from '../modell'

export const istGekauft = (p: Position) => p.status === 'bestellt' || p.status === 'gekauft'

/**
 * Was eine Position kostet, für alle Stück zusammen. Vorhandenes kostet nichts, bei Bestelltem und Gekauftem gilt der
 * bezahlte Betrag, sonst der Preis. `null` heißt: unbekannt.
 */
export function kostenVon(position: Position, produkt: Produkt): number | null {
  if (position.status === 'habe') return 0
  const bezahlt = istGekauft(position) ? position.privat?.bezahltCent : null
  return bezahlt ?? (produkt.preis ? produkt.preis.cent * position.menge : null)
}
