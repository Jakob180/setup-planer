import { suchname } from '../datenbank'
import type { Preis, Produkt } from '../modell'

/**
 * Einzige Stelle, über die Preise ins Programm kommen. Heute liefern die JSON-Dateien die Preise.
 * Eine offizielle Shop-API kommt später als zweite Umsetzung dazu, ohne dass sich sonst etwas ändert.
 */
export interface Preisquelle {
  hole(produktIds: string[]): Promise<Map<string, Preis>>
}

export function jsonPreisquelle(produkte: Produkt[]): Preisquelle {
  return {
    hole: async (ids) => {
      const gesucht = new Set(ids)
      return new Map(produkte.flatMap((p) => (p.preis && gesucht.has(p.id) ? [[p.id, p.preis] as const] : [])))
    },
  }
}

/** Übernimmt neuere Preise. Fällt die Quelle aus, gelten die gespeicherten weiter. */
export async function mitPreisen(produkte: Produkt[], quelle: Preisquelle): Promise<Produkt[]> {
  try {
    const preise = await quelle.hole(produkte.map((p) => p.id))
    return produkte.map((p) => {
      const preis = preise.get(p.id)
      return preis ? { ...p, preis } : p
    })
  } catch {
    return produkte
  }
}

const TAG_MS = 24 * 60 * 60 * 1000
export const PREIS_GILT_TAGE = 30

/** Beide Daten im Format JJJJ-MM-TT */
export function preisAlterTage(preis: Preis, heute: string): number {
  return Math.round((Date.parse(heute) - Date.parse(preis.datum)) / TAG_MS)
}

export function preisVeraltet(preis: Preis, heute: string): boolean {
  return preisAlterTage(preis, heute) > PREIS_GILT_TAGE
}

/** Suche bei einem Preisvergleich. Nur ein Link: Wir rufen dort nichts ab, das ist nicht erlaubt. */
export const preissuche = (p: Produkt) => `https://geizhals.at/?fs=${encodeURIComponent(suchname(p))}`
