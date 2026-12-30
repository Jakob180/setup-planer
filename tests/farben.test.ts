import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'

const css = readFileSync(join(import.meta.dirname, '../src/ui/stil.css'), 'utf8')
const farben = new Map([...css.matchAll(/--([\w-]+): light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)].map(([, name, hell, dunkel]) => [name!, { hell: hell!, dunkel: dunkel! }]))
const bild = new Map([...css.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map(([, name, farbe]) => [name!, farbe!]))

/** Kontrast nach WCAG 2.1 */
function kontrast(a: string, b: string): number {
  const licht = (farbe: string) => {
    const [r, g, blau] = [1, 3, 5].map((i) => parseInt(farbe.slice(i, i + 2), 16) / 255).map((k) => (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4))
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * blau!
  }
  const [hell, dunkel] = [licht(a), licht(b)].toSorted((x, y) => y - x)
  return (hell! + 0.05) / (dunkel! + 0.05)
}

const TEXT: [string, string[]][] = [
  ['tinte', ['grund', 'flaeche', 'zart']],
  ['leise', ['grund', 'flaeche', 'zart']],
  ['akzent', ['grund', 'flaeche', 'zart']],
  ['auf-akzent', ['akzent']],
  ['fehler', ['grund', 'flaeche', 'fehler-grund']],
  ['warnung', ['warnung-grund']],
]

describe('Farben', () => {
  for (const thema of ['hell', 'dunkel'] as const) {
    test(`Text ist lesbar: ${thema}`, () => {
      for (const [vorne, hinten] of TEXT) for (const h of hinten) {
        expect(kontrast(farben.get(vorne)![thema], farben.get(h)![thema]), `${vorne} auf ${h}`).toBeGreaterThanOrEqual(4.5)
      }
    })
    test(`Felder und Kästchen heben sich ab: ${thema}`, () => {
      for (const h of ['grund', 'flaeche']) expect(kontrast(farben.get('rand')![thema], farben.get(h)![thema]), `rand auf ${h}`).toBeGreaterThanOrEqual(3)
    })
  }

  test('auf der Bühne ist auch an der hellsten Stelle der Wand alles lesbar', () => {
    for (const vorne of ['tinte', 'leise', 'akzent', 'fehler']) expect(kontrast(farben.get(vorne)!.dunkel, bild.get('wand-hell')!), vorne).toBeGreaterThanOrEqual(4.5)
  })

  test('die Nummern sind in Liste und Zeichnung gleich und lesbar', () => {
    expect(kontrast(bild.get('auf-nummer')!, bild.get('nummer')!)).toBeGreaterThanOrEqual(4.5)
  })
})
