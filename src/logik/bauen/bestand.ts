import { suchname } from '../datenbank'
import type { Produkt, Setup } from '../modell'

export type Bestandswert = {
  /** Summe der selbst eingetragenen Werte */
  wertCent: number
  /** So viele Positionen haben noch keinen Wert */
  ohneWert: number
}

/** Gebrauchtpreise kennen wir nicht, deshalb wird hier nichts geschätzt, nur zusammengezählt. Neupreise: siehe vergleichspreis. */
export function bestandswert(setup: Setup): Bestandswert {
  const summe: Bestandswert = { wertCent: 0, ohneWert: 0 }
  for (const p of setup.positionen) {
    const wert = p.privat?.wertCent ?? null
    if (wert === null) summe.ohneWert++
    else summe.wertCent += wert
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
