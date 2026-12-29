import { suchname } from '../datenbank'
import { produktVon, type Welt } from '../empfehlung'
import type { Produkt, Setup } from '../modell'

export type Bestandswert = {
  /** Summe der selbst eingetragenen Werte */
  wertCent: number
  /** So viele Positionen haben noch keinen Wert */
  ohneWert: number
  /** Heutiger Neupreis aller Teile, die im Katalog stehen */
  neuCent: number
  neuAnzahl: number
}

/** Gebrauchtpreise kennt der Katalog nicht, deshalb wird hier nichts geschätzt, nur zusammengezählt. */
export function bestandswert(setup: Setup, welt: Welt): Bestandswert {
  const summe: Bestandswert = { wertCent: 0, ohneWert: 0, neuCent: 0, neuAnzahl: 0 }
  for (const p of setup.positionen) {
    const wert = p.privat?.wertCent ?? null
    if (wert === null) summe.ohneWert++
    else summe.wertCent += wert
    const neu = p.teil.art === 'katalog' ? produktVon(p, welt)?.preis?.cent : undefined
    if (neu === undefined) continue
    summe.neuCent += neu * p.menge
    summe.neuAnzahl++
  }
  return summe
}

/** Fertige Suchen auf Gebrauchtmärkten. Wir rufen dort nichts ab, der Nutzer schaut selbst nach. */
export function marktplaetze(p: Produkt): { name: string; url: string }[] {
  const suche = encodeURIComponent(suchname(p))
  return [
    { name: 'willhaben', url: `https://www.willhaben.at/iad/kaufen-und-verkaufen/marktplatz?keyword=${suche}` },
    { name: 'eBay, verkaufte Artikel', url: `https://www.ebay.at/sch/i.html?_nkw=${suche}&LH_Sold=1&LH_Complete=1` },
  ]
}
