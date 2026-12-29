import type { Gegeben } from '../bedarf'
import { kostenVon } from '../kauf/kosten'
import type { Position, Produkt, Setup } from '../modell'
import type { Welt } from './typen'

export const HABE_GRUND = 'Hast du schon, dafür fällt nichts an.'

export function produktVon(position: Position, welt: Welt): Produkt | null {
  const { teil } = position
  return teil.art === 'eigen' ? teil.produkt : (welt.katalog.find((p) => p.id === teil.produktId) ?? null)
}

/** Diese Teile lässt jede Automatik in Ruhe: selbst gewählt, vorhanden oder schon bestellt. */
export const festeAus = (setup: Setup): Position[] => setup.positionen.filter((p) => p.fixiert || p.status !== 'will')

export const alsHabe = (vorhanden: Produkt[]): Position[] =>
  vorhanden.map((produkt, i) => ({
    id: `habe-${produkt.kategorie}-${i + 1}`,
    kategorie: produkt.kategorie,
    menge: 1,
    teil: { art: 'eigen', produkt },
    status: 'habe',
    fixiert: true,
    begruendung: HABE_GRUND,
  }))

export type FestesTeil = Gegeben & { kostenCent: number }

export const gegebenAus = (feste: Position[], welt: Welt): FestesTeil[] =>
  feste.flatMap((p) => {
    const produkt = produktVon(p, welt)
    return produkt ? [{ id: p.id, menge: p.menge, produkt, kostenCent: kostenVon(p, produkt) ?? 0 }] : []
  })

/** Die Produkte der vorhandenen Teile, jedes so oft wie seine Menge. So stehen sie in den Antworten. */
export const vorhandeneAus = (positionen: Position[], welt: Welt): Produkt[] =>
  gegebenAus(positionen.filter((p) => p.status === 'habe'), welt).flatMap((g) => Array<Produkt>(g.menge).fill(g.produkt))
