import type { Produkt, Setup } from '../modell'
import { prozessorSchluessel } from '../modell/chip'
import { ECKDATEN } from './eckdaten'

const BEKANNT = new Map((ECKDATEN.cpu ?? []).filter((f) => f.feld === 'chip').flatMap((f) => (f.optionen ?? []).map((o) => [prozessorSchluessel(o.text), o.wert])))

/** Trägt bei einem Prozessor ein, zu welchen Messwerten er gehört, wenn der Name das eindeutig sagt. */
export function mitChip(p: Produkt): Produkt {
  if (p.kategorie !== 'cpu' || p.daten.chip !== null) return p
  const schluessel = prozessorSchluessel(`${p.hersteller} ${p.modell}`)
  const chip = schluessel && BEKANNT.get(schluessel)
  return chip ? { ...p, daten: { ...p.daten, chip } } : p
}

/** Gespeicherte Teile sind Abschriften. Kommen Messwerte dazu, wissen sie davon nichts, deshalb wird beim Laden nachgetragen. */
export const mitChips = (s: Setup): Setup => ({
  ...s,
  antworten: s.antworten && { ...s.antworten, vorhanden: s.antworten.vorhanden.map(mitChip) },
  positionen: s.positionen.map((p) => (p.teil.art === 'eigen' ? { ...p, teil: { ...p.teil, produkt: mitChip(p.teil.produkt) } } : p)),
})
