import { z } from 'zod'
import { produktVon, type Welt } from '../empfehlung'
import type { Setup } from '../modell'
import { istGekauft, kostenVon } from './kosten'

export { istGekauft, kostenVon } from './kosten'

export type Kaufstand = {
  /** Summe der eingetragenen Beträge */
  bezahltCent: number
  /** Voraussichtliche Kosten von allem, wozu noch kein Betrag eingetragen ist */
  offenCent: number
  /** So viele Positionen sind bestellt oder gekauft */
  erledigt: number
  /** So viele gehören zum Einkauf. Vorhandenes zählt nicht dazu. */
  gesamt: number
  /** Bestellt oder gekauft, aber ohne Betrag */
  ohneBetrag: number
}

export function kaufstand(setup: Setup, welt: Welt): Kaufstand {
  const stand: Kaufstand = { bezahltCent: 0, offenCent: 0, erledigt: 0, gesamt: 0, ohneBetrag: 0 }
  for (const p of setup.positionen) {
    const produkt = produktVon(p, welt)
    if (!produkt || p.status === 'habe') continue
    const bezahlt = istGekauft(p) && typeof p.privat?.bezahltCent === 'number'
    stand.gesamt++
    if (istGekauft(p)) stand.erledigt++
    if (istGekauft(p) && !bezahlt) stand.ohneBetrag++
    stand[bezahlt ? 'bezahltCent' : 'offenCent'] += kostenVon(p, produkt) ?? 0
  }
  return stand
}

/** Ein echtes Datum aus unserem Jahrhundert. Datumsfelder liefern beim Tippen auch Jahre wie 0002 oder 20277. */
export const istDatum = (text: string) => /^20\d\d-/.test(text) && z.iso.date().safeParse(text).success

/** Aus dem 29. Februar wird, wenn nötig, der 28. */
export function jahreSpaeter(iso: string, jahre: number): string {
  const [jahr, rest] = [Number(iso.slice(0, 4)) + jahre, iso.slice(4)]
  const schaltjahr = (jahr % 4 === 0 && jahr % 100 !== 0) || jahr % 400 === 0
  return `${jahr}${rest === '-02-29' && !schaltjahr ? '-02-28' : rest}`
}
