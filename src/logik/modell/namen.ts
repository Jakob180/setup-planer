import type { Aufloesung, Kategorie } from './produkt'

export const KATEGORIE_NAMEN: Record<Kategorie, string> = {
  cpu: 'Prozessor', kuehler: 'Kühler', mainboard: 'Mainboard', ram: 'Arbeitsspeicher', grafikkarte: 'Grafikkarte',
  ssd: 'SSD', netzteil: 'Netzteil', gehaeuse: 'Gehäuse', monitor: 'Monitor', tastatur: 'Tastatur', maus: 'Maus',
  headset: 'Headset', betriebssystem: 'Betriebssystem',
}

export const AUFLOESUNG_NAMEN: Record<Aufloesung, string> = { fhd: 'Full HD', wqhd: 'WQHD', uhd: '4K' }

/** 1.234,5 – mit Punkt als Tausendertrennung, wie in Preisen gewohnt */
export const zahl = (x: number) => x.toLocaleString('de-DE')
export const euro = (cent: number) => `${(cent / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`
/** Hält Zahl und Einheit in einer Zeile. */
export const festeEinheiten = (text: string) => text.replace(/(\d) (?=(?:€|W|mm|GB|TB|Hz|FPS|×)(?!\p{L}))/gu, '$1\u00a0').replace(/× (?=\d)/g, '×\u00a0')
export const speicherGroesse = (gb: number) => (gb >= 1000 ? `${zahl(gb / 1000)} TB` : `${gb} GB`)
