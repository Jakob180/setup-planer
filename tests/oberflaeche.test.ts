import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { leeresSetup, setze } from '../src/logik/bauen'
import { empfehle, type Welt } from '../src/logik/empfehlung'
import { KATEGORIEN, PC_TEILE, antwortenSchema, leeresProdukt, type Kategorie, type Setup } from '../src/logik/modell'
import { BEISPIELE } from '../src/ui/beispiele'
import { FELD_NAMEN } from '../src/ui/format'
import { ALLE_GRUPPEN, gruppen, nummern } from '../src/ui/gruppen'

const welt: Welt = { katalog, fps: fpsTabellen }
const leer = leeresSetup('plan', 'Mein Plan')
const mit = (...kategorien: Kategorie[]): Setup => kategorien.reduce((s, k) => setze(s, { kategorie: k, teil: { art: 'eigen', produkt: leeresProdukt(k, k) } }, welt), leer)
const zeilen = (s: Setup) => gruppen(s).flatMap((g) => g.zeilen)

describe('Gruppen der Teileliste', () => {
  test('jede Kategorie steht genau einmal da, als Zeile oder als Plus', () => {
    expect(ALLE_GRUPPEN.flatMap((g) => g.kategorien).toSorted()).toEqual(KATEGORIEN.toSorted())
    for (const s of [leer, mit('laptop'), mit('cpu', 'nas'), mit('tisch', 'laptop', 'ssd')]) {
      expect(gruppen(s).flatMap((g) => [...g.zeilen, ...g.weitere]).toSorted()).toEqual(KATEGORIEN.toSorted())
    }
  })

  test('am Anfang stehen die üblichen Plätze da, alles andere kommt auf Wunsch dazu', () => {
    expect(zeilen(leer)).toEqual([...PC_TEILE, 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem'])
    expect(zeilen(mit('stuhl'))).toContain('stuhl')
  })

  test('wer einen Laptop nimmt, sieht keine leeren Plätze für PC-Teile und Windows', () => {
    expect(zeilen(mit('laptop'))).toEqual(['laptop', 'monitor', 'tastatur', 'maus', 'headset'])
    expect(gruppen(mit('laptop'))[0]!.name).toBe('Laptop')
    // Mit dem ersten PC-Teil ist klar, dass auch ein PC entsteht.
    expect(zeilen(mit('laptop', 'ssd'))).toEqual(expect.arrayContaining(PC_TEILE))
  })

  test('zum NAS gehört ein Platz für die Festplatte', () => {
    expect(zeilen(mit('nas'))).toEqual(expect.arrayContaining(['nas', 'festplatte']))
  })

  test('die Nummern folgen der Reihenfolge auf der Seite', () => {
    const s = mit('monitor', 'cpu', 'laptop', 'nas', 'tasche', 'webcam')
    const nr = nummern(s)
    const kategorien = zeilen(s).filter((k) => s.positionen.some((p) => p.kategorie === k))
    expect(kategorien.map((k) => nr.get(s.positionen.find((p) => p.kategorie === k)!.id))).toEqual([1, 2, 3, 4, 5, 6])
  })
})

test('jedes technische Feld hat einen deutschen Namen', () => {
  for (const k of KATEGORIEN) for (const feld of Object.keys(leeresProdukt(k, 'x').daten)) expect(FELD_NAMEN[feld], `${k}.${feld}`).toBeDefined()
})

test.each(BEISPIELE.map((b) => [b.name, b.antworten] as const))('%s ergibt einen fertigen Plan im Budget', (_, antworten) => {
  expect(antwortenSchema.parse(antworten)).toEqual(antworten)
  expect(empfehle(antworten, welt).art).toBe('ok')
})
