import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { leeresSetup, setze, setzeMenge } from '../src/logik/bauen'
import type { Welt } from '../src/logik/empfehlung'
import { leeresProdukt, type Gaming, type Kategorie, type Setup } from '../src/logik/modell'
import { vergleiche } from '../src/logik/vergleich'

const welt: Welt = { katalog, fps: fpsTabellen }
const gaming: Gaming = { spiele: ['cyberpunk'], aufloesung: 'wqhd', zielFps: 60, grafik: 'hoch' }

function mit(name: string, ids: string[], status: 'will' | 'habe' = 'will'): Setup {
  return ids.reduce((s, id) => {
    const p = katalog.find((x) => x.id === id)
    if (!p) throw new Error(`${id} fehlt im Katalog`)
    return setze(s, { kategorie: p.kategorie, teil: { art: 'katalog', produktId: id }, status }, welt)
  }, leeresSetup(name, name))
}
const chip = (c: string) => katalog.find((p) => (p.kategorie === 'grafikkarte' || p.kategorie === 'cpu') && p.daten.chip === c && p.preis)!.id
const cpu = chip('ryzen-7-9800x3d')
const [schwach, stark] = [chip('rtx-3050-6gb'), chip('rtx-5080')]
const zeile = (setups: Setup[], id: string, g: Gaming | null = null) => vergleiche(setups, g, welt).find((z) => z.id === id)!
const texte = (setups: Setup[], id: string, g: Gaming | null = null) => zeile(setups, id, g).werte.map((w) => w.zeilen.map((z) => z.text))
const beste = (setups: Setup[], id: string, g: Gaming | null = null) => zeile(setups, id, g).werte.map((w) => w.bester)

describe('Teile nebeneinander', () => {
  const [a, b] = [mit('a', [cpu, schwach, 'logitech-k120-weiss']), mit('b', [cpu, stark])]

  test('gleiche Zeilen sind als gleich erkannt, andere nicht', () => {
    expect(zeile([a, b], 'cpu').gleich).toBe(true)
    expect(zeile([a, b], 'grafikkarte').gleich).toBe(false)
  })

  test('was einem Setup fehlt, steht so da, und was allen fehlt, gar nicht', () => {
    expect(texte([a, b], 'tastatur')).toEqual([['Logitech K120'], ['Nicht dabei']])
    expect(zeile([a, b], 'tastatur').gleich).toBe(false)
    expect(zeile([a, b], 'maus')).toBeUndefined()
  })

  test('mehrere Teile einer Kategorie stehen alle da, mit Anzahl', () => {
    const ssds = katalog.filter((p) => p.kategorie === 'ssd').slice(0, 2)
    const zwei = mit('zwei', ssds.map((p) => p.id))
    const mehr = setzeMenge(zwei, zwei.positionen[0]!.id, 2, welt)
    expect(texte([mehr, a], 'ssd')[0]).toEqual([`2 × ${ssds[0]!.hersteller} ${ssds[0]!.modell}`, `${ssds[1]!.hersteller} ${ssds[1]!.modell}`])
  })
})

describe('Preis', () => {
  const [a, b] = [mit('a', [cpu, schwach]), mit('b', [cpu, stark])]
  const ohnePreis = setze(a, { kategorie: 'maus', teil: { art: 'eigen', produkt: leeresProdukt('maus', 'Alte Maus') } }, welt)

  test('das günstigste Setup ist markiert, bei Gleichstand keines', () => {
    expect(beste([b, a], 'preis')).toEqual([false, true])
    expect(beste([a, a], 'preis')).toEqual([false, false])
  })

  test('fehlt ein Preis, steht es dabei, und das Setup gilt nicht als das günstigste', () => {
    expect(beste([ohnePreis, b], 'preis')).toEqual([false, false])
    expect(zeile([ohnePreis, b], 'preis').werte[0]!.zeilen[0]!.zusatz).toContain('Alte Maus')
  })

  test('was schon am Tisch steht, kostet nichts und gewinnt deshalb auch keinen Preisvergleich', () => {
    const jetzt = mit('jetzt', [cpu, schwach], 'habe')
    expect(texte([jetzt, b, a], 'preis')[0]).toEqual(['Schon da'])
    expect(beste([jetzt, b, a], 'preis')).toEqual([false, false, true])
  })
})

describe('FPS', () => {
  const [a, b] = [mit('a', [cpu, schwach]), mit('b', [cpu, stark])]

  test('gelten für alle mit denselben Einstellungen, egal, was im Setup steht', () => {
    const anders: Setup = { ...a, gaming: { ...gaming, aufloesung: 'fhd', grafik: 'niedrig' } }
    expect(texte([anders, b], 'fps-cyberpunk', gaming)).toEqual(texte([a, b], 'fps-cyberpunk', gaming))
  })

  test('das schnellste ist nur markiert, wenn sich die Bereiche nicht überschneiden', () => {
    expect(beste([a, b], 'fps-cyberpunk', gaming)).toEqual([false, true])
    expect(beste([b, b], 'fps-cyberpunk', gaming)).toEqual([false, false])
  })

  test('ohne Schätzung steht das da, auch beim Laptop', () => {
    const laptop = mit('laptop', [katalog.find((p) => p.kategorie === 'laptop')!.id])
    expect(texte([a, laptop], 'fps-cyberpunk', gaming)[1]).toEqual(['Keine Schätzung'])
  })

  test('ohne gewählte Spiele oder ganz ohne PC gibt es keine FPS-Zeile', () => {
    expect(vergleiche([a, b], null, welt).some((z) => z.id.startsWith('fps'))).toBe(false)
    const maus = mit('maus', ['logitech-m185'])
    expect(vergleiche([maus, maus], gaming, welt).some((z) => z.id.startsWith('fps'))).toBe(false)
  })
})

test('ob alles zusammenpasst, steht für jedes Setup da', () => {
  const am4 = katalog.find((p) => p.kategorie === 'mainboard' && p.daten.sockel === 'AM4')!.id
  const [passtNicht, einzeln] = [mit('a', [cpu, am4]), mit('b', [cpu])]
  expect(texte([passtNicht, einzeln], 'pruefung')[0]![0]).toMatch(/Fehler/)
})

test('jede Zeile hat für jedes Setup genau einen Wert', () => {
  const kategorien: Kategorie[] = ['monitor', 'laptop', 'stuhl']
  const setups = kategorien.map((k) => mit(k, [katalog.find((p) => p.kategorie === k)!.id]))
  for (const z of vergleiche(setups, gaming, welt)) expect(z.werte, z.id).toHaveLength(3)
})
