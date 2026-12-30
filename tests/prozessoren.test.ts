import { describe, expect, test } from 'vitest'
import tests from '../daten/fps/prozessor-tests.json'
import { fpsTabellen } from '../src/fps-daten'
import { schaetzeFps } from '../src/logik/fps'
import { SPIELE } from '../src/logik/modell'

type Test = { name: string; quelle: string; werte: Record<string, number>; cs2?: Record<string, number> }

const von = (chip: string) => fpsTabellen.prozessoren.find((p) => p.chip === chip)!
const umgerechnet = fpsTabellen.prozessoren.filter((p) => p.vergleich)
const testVon = (quelle: string) => (Object.values(tests) as Test[]).find((t) => t.quelle === quelle)!

/** Wer einen Wert ändert, muss ihn aus einem Test belegen können. Hier wird jede Umrechnung nachgerechnet. */
describe('umgerechnete Prozessoren', () => {
  test('es sind alle, die TechSpot nicht selbst gemessen hat', () => {
    expect(umgerechnet.length).toBeGreaterThan(45)
    expect(fpsTabellen.prozessoren.filter((p) => !p.vergleich && p.abgeleitet)).toEqual([])
  })

  test.each(umgerechnet)('$name', (p) => {
    const t = testVon(p.abgeleitet!.quelle)
    const v = von(p.vergleich!)
    const verhaeltnis = t.werte[p.chip]! / t.werte[v.chip]!
    expect(p.index).toBe(Math.round(v.index * verhaeltnis * 10) / 10)
    expect(p.abgeleitet!.erklaerung).toBe(`Bei ${t.name} ${Math.round(verhaeltnis * 100)} Prozent so schnell wie der ${v.name}.`)
    const cs2 = t.cs2?.[p.chip]
    expect(p.umgerechnet ?? {}).toEqual(cs2 ? { cs2: Math.round(((v.grenzen.cs2 ?? v.umgerechnet!.cs2!) * cs2) / t.cs2![v.chip]!) } : {})
  })

  test('die Vergleiche führen immer zu einem gemessenen Prozessor', () => {
    for (const p of umgerechnet) {
      const weg = [p]
      while (weg.at(-1)!.vergleich) {
        weg.push(von(weg.at(-1)!.vergleich!))
        expect(weg.length).toBeLessThan(6)
      }
      expect(weg.at(-1)!.grenzen.cs2).toBeGreaterThan(0)
    }
  })

  test('wo zwei Seiten dieselben Prozessoren gemessen haben, passen die Werte zusammen', () => {
    const gemessen = fpsTabellen.prozessoren.filter((p) => !p.vergleich)
    for (const t of Object.values(tests) as Test[]) {
      const faktoren = gemessen.flatMap((p) => (t.werte[p.chip] ? [p.index / t.werte[p.chip]!] : []))
      if (faktoren.length > 1) expect(Math.max(...faktoren) / Math.min(...faktoren)).toBeLessThan(1.2)
    }
  })
})

describe('Ryzen 5 5600X', () => {
  const richtwert = (prozessor: string, spiel: (typeof SPIELE)[number]) => {
    const s = schaetzeFps({ spiel, aufloesung: 'fhd', grafik: 'mittel', karte: 'rtx-5090', prozessor }, fpsTabellen)
    return s.art === 'keine' ? null : s.richtwert
  }

  test('bekommt eine Schätzung', () => {
    expect(schaetzeFps({ spiel: 'cs2', aufloesung: 'fhd', grafik: 'mittel', karte: 'rtx-3060', prozessor: 'ryzen-5-5600x' }, fpsTabellen)).toMatchObject({ von: expect.any(Number) as number })
  })

  test.each(SPIELE.filter((s) => s !== 'minecraft'))('liegt in %s zwischen dem 5600 und dem 5800X', (spiel) => {
    expect(richtwert('ryzen-5-5600x', spiel)).toBeGreaterThanOrEqual(richtwert('ryzen-5-5600', spiel)!)
    expect(richtwert('ryzen-5-5600x', spiel)).toBeLessThanOrEqual(richtwert('ryzen-7-5800x', spiel)!)
  })
})

describe('unbekannter Prozessor', () => {
  const ohne = (spiel: (typeof SPIELE)[number]) => schaetzeFps({ spiel, aufloesung: 'fhd', grafik: 'mittel', karte: 'rtx-3060', prozessor: null }, fpsTabellen)

  test('gibt es für die Karte keine Obergrenze, liegt es trotzdem am Prozessor und nicht am Spiel', () => {
    expect(ohne('valorant')).toEqual({ art: 'keine', grund: 'prozessor', hoechstens: null })
    expect(ohne('cs2')).toMatchObject({ art: 'keine', grund: 'prozessor', hoechstens: expect.any(Number) as number })
  })
})
