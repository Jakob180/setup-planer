import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { bewerte, empfehle, guenstiger, produktVon, staerker, type Welt } from '../src/logik/empfehlung'
import { DIENSTE, FAECHER, PROGRAMMIER_ARTEN, UMFANG, VIDEO_ARTEN, leeresProdukt, type Antworten, type DatenVon, type Kategorie, type Produkt, type ProduktVon, type Setup, type Zweck } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const euro = (x: number) => x * 100
const mit = (zwecke: Partial<Pick<Antworten, Zweck>>, mehr: Partial<Antworten> = {}): Antworten =>
  ({ ...officeAntworten, office: null, budgetCent: euro(3000), zwecke: Object.keys(zwecke) as Zweck[], ...zwecke, ...mehr })
const laptop = { ...officeAntworten.vorlieben, geraet: 'laptop' as const }
const server = { dienste: ['dateien' as const], speicherTb: 4 as const, ausfallsicher: true, geraet: 'nas' as const }

function ok(a: Antworten): Setup {
  const e = empfehle(a, welt)
  if (e.art !== 'ok') throw new Error(`erwartet: ok, bekommen: ${JSON.stringify(e).slice(0, 300)}`)
  return e.setup
}
const teil = (s: Setup, id: string): Produkt | undefined => {
  const p = s.positionen.find((x) => x.id === id)
  return p && (produktVon(p, welt) ?? undefined)
}
const daten = <K extends Kategorie>(s: Setup, id: K) => teil(s, id)?.daten as DatenVon<K> | undefined

describe('Jeder Zweck ergibt ein Setup, das zusammenpasst', () => {
  const faelle: [string, Antworten][] = [
    ...FAECHER.map((f): [string, Antworten] => [`Schule ${f}`, mit({ schule: { faecher: [f], unterwegs: true } })]),
    ...PROGRAMMIER_ARTEN.map((p): [string, Antworten] => [`Programmieren ${p}`, mit({ programmieren: { arten: [p], monitore: 2, stundenProTag: 6 } })]),
    ...VIDEO_ARTEN.map((v): [string, Antworten] => [`Video ${v}`, mit({ video: { arten: [v] } })]),
    ['Streaming', mit({ streaming: { kamera: true } })],
    ...DIENSTE.map((d): [string, Antworten] => [`Server ${d}`, mit({ server: { ...server, dienste: [d] } })]),
    ...DIENSTE.map((d): [string, Antworten] => [`Server am PC ${d}`, mit({ server: { ...server, dienste: [d], geraet: 'pc' } })]),
  ]
  const lagen: [string, (a: Antworten) => Antworten][] = [
    ['mit PC, 5000 €', (a) => ({ ...a, budgetCent: euro(5000), umfang: ['pc', 'monitor', 'betriebssystem'] })],
    ['mit Laptop, 3000 €', (a) => ({ ...a, vorlieben: laptop, umfang: ['pc', 'monitor', 'betriebssystem', 'tasche'] })],
    ['alles, 1500 €', (a) => ({ ...a, budgetCent: euro(1500), umfang: [...UMFANG] })],
    ['alles, 6000 €', (a) => ({ ...a, budgetCent: euro(6000), umfang: [...UMFANG] })],
  ]
  test.each(faelle.flatMap(([zweck, a]) => lagen.map(([lage, f]): [string, string, Antworten] => [zweck, lage, f(a)])))('%s %s', (_z, _l, a) => {
    const e = empfehle(a, welt)
    if (e.art === 'unmoeglich') throw new Error(e.erklaerung)
    const s = e.art === 'ok' ? e.setup : e.guenstigstes
    const b = bewerte(s, welt)
    if (e.art === 'ok') expect(b.preisCent).toBeLessThanOrEqual(a.budgetCent)
    else expect(b.preisCent).toBe(a.budgetCent + e.fehltCent)
    expect(b.pruefungen.filter((p) => p.ergebnis === 'fehler' || p.ergebnis === 'nicht-pruefbar')).toEqual([])
    for (const p of s.positionen) {
      expect(p.begruendung).toMatch(/^[A-ZÄÖÜ0-9].{15,}\.$/)
      expect(p.begruendung).not.toMatch(/null|undefined|NaN|\?/)
    }
  })
})

describe('Laptop', () => {
  test('steht statt der PC-Teile da, samt passender Tasche', () => {
    const s = ok(mit({ schule: { faecher: ['texte'], unterwegs: true } }, { budgetCent: euro(1200), vorlieben: laptop, umfang: ['pc', 'tasche', 'betriebssystem'] }))
    expect(s.positionen.map((p) => p.kategorie)).toEqual(['laptop', 'tasche'])
    expect(daten(s, 'tasche')!.maxZoll).toBeGreaterThanOrEqual(daten(s, 'laptop')!.zoll!)
    expect(daten(s, 'laptop')!.system).not.toBe('ohne')
  })

  test('fürs technische Zeichnen hat er eine eigene Grafikkarte und kein macOS', () => {
    const s = ok(mit({ schule: { faecher: ['cad'], unterwegs: false } }, { vorlieben: laptop, umfang: ['pc', 'betriebssystem'] }))
    expect(daten(s, 'laptop')).toMatchObject({ system: 'windows' })
    expect(daten(s, 'laptop')!.vramGb).toBeGreaterThanOrEqual(4)
  })

  test('zum Programmieren mit Containern kein Snapdragon, für Texte ist er in Ordnung', () => {
    const billigster = (a: Antworten) => empfehle({ ...a, budgetCent: euro(560), vorlieben: laptop, umfang: ['pc'] }, welt)
    expect(billigster(mit({ schule: { faecher: ['texte'], unterwegs: false } })).art).toBe('ok')
    expect(billigster(mit({ programmieren: { arten: ['container'], monitore: 1, stundenProTag: 4 } })).art).toBe('zu-teuer')
  })

  test('wer viel unterwegs ist, bekommt von zwei sonst gleichen Geräten das leichtere, sonst das günstigere', () => {
    const vorlage = katalog.find((p) => p.id === 'hp-probook-4-g2ir-14') as ProduktVon<'laptop'>
    const geraet = (id: string, cent: number, gewichtG: number) => ({ ...vorlage, id, preis: { ...vorlage.preis!, cent }, daten: { ...vorlage.daten, gewichtG } })
    const auswahl: Welt = { ...welt, katalog: [geraet('schwer', euro(800), 2100), geraet('leicht', euro(900), 1300)] }
    const wahl = (unterwegs: boolean) => {
      const e = empfehle(mit({ schule: { faecher: ['texte'], unterwegs } }, { vorlieben: laptop, umfang: ['pc'] }), auswahl)
      return e.art === 'ok' && e.setup.positionen[0]!.teil
    }
    expect(wahl(true)).toMatchObject({ produktId: 'leicht' })
    expect(wahl(false)).toMatchObject({ produktId: 'schwer' })
  })

  test('gibt es für den einzigen passenden Laptop keine Tasche, wird ohne geplant und das gesagt', () => {
    const s = ok(mit({ video: { arten: ['video-4k'] } }, { vorlieben: laptop, umfang: ['pc', 'tasche'] }))
    expect(s.positionen.map((p) => p.kategorie)).toEqual(['laptop'])
    expect(bewerte(s, welt).wuensche.map((w) => w.text)).toContain('Für einen Laptop mit 18 Zoll haben wir keine passende Tasche im Katalog.')
  })

  test('Stärker und Günstiger tauschen ihn als Ganzes', () => {
    const s = ok(mit({ schule: { faecher: ['texte'], unterwegs: true } }, { budgetCent: euro(1000), vorlieben: laptop, umfang: ['pc', 'tasche'] }))
    const mehr = staerker(s, welt)!
    expect(mehr.aenderungen.some((x) => x.kategorie === 'laptop')).toBe(true)
    expect(bewerte(mehr.setup, welt).pruefungen.filter((p) => p.ergebnis !== 'ok')).toEqual([])
    expect(bewerte(guenstiger(s, welt)!.setup, welt).preisCent).toBeLessThan(bewerte(s, welt).preisCent)
  })
})

describe('Server', () => {
  test('NAS mit zwei Platten in der gewünschten Größe, für Container mit genug Arbeitsspeicher', () => {
    const s = ok(mit({ server: { ...server, dienste: ['dateien', 'container'] } }))
    expect(s.positionen.map((p) => [p.kategorie, p.menge])).toEqual([['nas', 1], ['festplatte', 2]])
    expect(daten(s, 'festplatte')).toMatchObject({ gb: 4000, dauerbetrieb: true })
    expect(daten(s, 'nas')!.ramGb).toBeGreaterThanOrEqual(4)
  })

  test('auf dem PC: Gehäuse und Mainboard haben Platz für beide Platten', () => {
    const s = ok(mit({ server: { ...server, geraet: 'pc' } }, { umfang: ['pc'] }))
    expect(daten(s, 'gehaeuse')!.festplattenPlaetze).toBeGreaterThanOrEqual(2)
    expect(bewerte(s, welt).pruefungen.find((p) => p.regel === 'festplatten')?.ergebnis).toBe('ok')
  })

  test('ein vorhandenes NAS mit nur einem Einschub wird beim Namen genannt', () => {
    const vorhanden = [leeresProdukt('nas', 'Altes NAS', { schaechte: 1 })]
    const e = empfehle(mit({ server }, { vorhanden }), welt)
    expect(e.art === 'unmoeglich' && e.erklaerung).toContain('Altes NAS')
  })
})

describe('Arbeitsplatz', () => {
  const buero = (stundenProTag: number, monitore: number, budget = 4000) => ok({
    ...officeAntworten, budgetCent: euro(budget), umfang: ['monitor', 'tisch', 'stuhl'], office: { programme: ['office'], monitore, stundenProTag },
  })

  test('wer acht Stunden sitzt, bekommt Lendenstütze, verstellbare Armlehnen und einen Tisch zum Stehen', () => {
    const s = buero(8, 1)
    expect(daten(s, 'stuhl')).toMatchObject({ lordose: true, armlehnen: 'verstellbar' })
    expect(daten(s, 'tisch')).toMatchObject({ stehhoehe: true })
  })

  test('für eine Stunde am Tag reicht etwas Einfaches', () => {
    expect(bewerte(buero(1, 1), welt).preisCent).toBeLessThan(bewerte(buero(8, 1), welt).preisCent)
    expect(daten(buero(1, 1), 'tisch')).toMatchObject({ stehhoehe: false })
  })

  test('zwei Monitore haben auf dem Tisch nebeneinander Platz', () => {
    const s = buero(4, 2)
    expect(daten(s, 'tisch')!.breiteCm).toBeGreaterThanOrEqual(140)
    expect(bewerte(s, welt).pruefungen.find((p) => p.regel === 'tischbreite')?.ergebnis).toBe('ok')
  })
})

test('KI auf der Grafikkarte: nur NVIDIA', () => {
  const s = ok(mit({ programmieren: { arten: ['ki'], monitore: 1, stundenProTag: 4 } }, { budgetCent: euro(6000), umfang: ['pc'] }))
  expect(daten(s, 'grafikkarte')!.chip).toMatch(/^rtx/)
  expect(daten(s, 'grafikkarte')!.vramGb).toBeGreaterThanOrEqual(8)
})

test('Streaming mit Kamera: Full HD, USB-Mikrofon und eine Videoleuchte', () => {
  const s = ok(mit({ streaming: { kamera: true } }, { umfang: ['mikrofon', 'webcam', 'licht'] }))
  expect(daten(s, 'webcam')!.aufloesung).not.toBe('hd')
  expect(daten(s, 'mikrofon')).toMatchObject({ anschluss: 'usb' })
  expect(daten(s, 'licht')).toMatchObject({ art: 'videoleuchte' })
})

test('zum Spielen bekommt die Maus einen genauen Sensor, fürs Büro genügt eine einfache', () => {
  const maus = (a: Antworten) => ok({ ...a, umfang: ['maus'] })
  expect(daten(maus(gamingAntworten), 'maus')!.dpi).toBeGreaterThanOrEqual(3200)
  expect(teil(maus(officeAntworten), 'maus')!.id).toBe('logitech-m185')
})

describe('Budget reicht nicht', () => {
  const texte = (a: Antworten) => {
    const e = empfehle({ ...a, budgetCent: euro(300) }, welt)
    if (e.art !== 'zu-teuer') throw new Error(e.art)
    return e.streichungen.map((s) => s.text)
  }

  test('bei mehreren Zwecken wird jeder einzeln zum Streichen angeboten', () => {
    const liste = texte(mit({ schule: { faecher: ['texte'], unterwegs: false }, video: { arten: ['video-4k'] }, server }))
    expect(liste).toContain('Auf Video und Foto verzichten')
    expect(liste).toContain('Auf den Server verzichten')
    expect(liste).not.toContain('Auf Schule und Uni verzichten')
  })

  test('mit nur einem Zweck bleibt er stehen', () => {
    expect(texte(officeAntworten).filter((t) => t.startsWith('Auf '))).toEqual([])
  })

  test('auch Tisch, Stuhl und Licht lassen sich streichen, ein PC statt des Laptops nicht', () => {
    const liste = texte({ ...officeAntworten, umfang: [...UMFANG] })
    expect(liste).toEqual(expect.arrayContaining(['Tisch weglassen', 'Stuhl weglassen', 'Licht weglassen']))
  })
})
