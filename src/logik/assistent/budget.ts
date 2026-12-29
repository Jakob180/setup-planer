const HOECHSTENS_EURO = 100_000

/**
 * Liest einen Betrag so, wie man ihn hierzulande tippt. "1.500" sind eintausendfünfhundert:
 * Genau drei Ziffern nach einem Trennzeichen gelten als Tausender, ein oder zwei als Cent.
 */
export function leseEuro(eingabe: string): number | null {
  const text = eingabe.replace(/[\s€]/g, '').replace(/,[-–]+$/, '')
  const treffer = /^(\d{1,3}(?:[.,]\d{3})+|\d+)(?:[.,](\d{1,2}))?$/.exec(text)
  if (!treffer) return null
  const euro = Number(treffer[1]!.replace(/[.,]/g, ''))
  const cent = euro * 100 + Number((treffer[2] ?? '').padEnd(2, '0'))
  return cent > 0 && euro <= HOECHSTENS_EURO ? cent : null
}
