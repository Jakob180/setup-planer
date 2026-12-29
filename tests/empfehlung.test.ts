import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { bewerte, empfehle, guenstiger, staerker, type Empfehlung, type Welt } from '../src/logik/empfehlung'
import { AUFLOESUNGEN, SPIELE, leeresProdukt, type Antworten, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }

function ok(a: Antworten, w = welt): Extract<Empfehlung, { art: 'ok' }> {
  const e = empfehle(a, w)
  if (e.art !== 'ok') throw new Error(`erwartet: ok, bekommen: ${JSON.stringify(e).slice(0, 300)}`)
  return e
}
const produkt = (setup: Setup, id: string): Produkt | undefined => {
  const teil = setup.positionen.find((p) => p.id === id)?.teil
  return teil?.art === 'eigen' ? teil.produkt : katalog.find((p) => p.id === teil?.produktId)
}
const daten = (setup: Setup, id: Kategorie) => produkt(setup, id)?.daten as Record<string, unknown> | undefined
const euro = (x: number) => x * 100

const BUDGETS = [600, 900, 1100, 1300, 1600, 2000, 2500, 3500].map(euro)
const raster: [string, Antworten][] = [
  ...AUFLOESUNGEN.flatMap((aufloesung) =>
    [60, 144].flatMap((zielFps) =>
      BUDGETS.map((budgetCent): [string, Antworten] => [
        `Gaming ${aufloesung} ${zielFps} FPS, ${budgetCent / 100} €`,
        { ...gamingAntworten, budgetCent, gaming: { spiele: ['cs2', 'cyberpunk'], aufloesung, zielFps, grafik: 'hoch' } },
      ]),
    ),
  ),
  ...BUDGETS.map((budgetCent): [string, Antworten] => [`Office, ${budgetCent / 100} €`, { ...officeAntworten, budgetCent }]),
  ...BUDGETS.map((budgetCent): [string, Antworten] => [
    `Beides mit allem, ${budgetCent / 100} €`,
    {
      ...gamingAntworten, budgetCent, zwecke: ['gaming', 'office'],
      umfang: ['pc', 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem'],
      gaming: { spiele: [...SPIELE], aufloesung: 'wqhd', zielFps: 100, grafik: 'mittel' },
      office: { programme: ['office', 'viele-gleichzeitig'], monitore: 2, stundenProTag: 8 },
      vorlieben: { leise: true, klein: true, rgb: 'nein', farbe: 'schwarz', wlan: true },
    },
  ]),
]

describe('Raster aus Budgets und Zwecken', () => {
  test.each(raster)('%s: im Budget und ohne Fehler, oder klar gesagt, was fehlt', (_name, a) => {
    const e = empfehle(a, welt)
    if (e.art === 'ok') {
      const b = bewerte(e.setup, welt)
      expect(b.preisCent).toBeLessThanOrEqual(a.budgetCent)
      expect(b.restCent).toBe(a.budgetCent - b.preisCent)
      expect(b.pruefungen.filter((p) => p.ergebnis !== 'ok')).toEqual([])
      expect(b.pruefungen.length).toBeGreaterThan(8)
    } else {
      if (e.art !== 'zu-teuer') throw new Error(e.art)
      expect(bewerte(e.guenstigstes, welt).preisCent).toBe(a.budgetCent + e.fehltCent)
    }
  })

  test('mehr Budget macht das Ergebnis nie schlechter', () => {
    const gruppen = Map.groupBy(raster, ([name]) => name.replace(/, \d+ €$/, ''))
    for (const gruppe of gruppen.values()) {
      const punkte = gruppe.map(([, a]) => empfehle(a, welt)).flatMap((e) => (e.art === 'ok' ? [bewerte(e.setup, welt).nutzen] : []))
      expect(punkte).toEqual(punkte.toSorted((x, y) => x - y))
    }
  })
})

describe('Empfehlung', () => {
  test('Office bekommt keine Grafikkarte, aber einen Prozessor mit Bildausgabe', () => {
    const { setup } = ok(officeAntworten)
    expect(produkt(setup, 'grafikkarte')).toBeUndefined()
    expect(daten(setup, 'cpu')).toMatchObject({ grafik: true })
  })

  test('erreicht ein günstiges Teil das Ziel, bleibt der Rest des Budgets übrig', () => {
    const a = { ...gamingAntworten, budgetCent: euro(4000), gaming: { ...gamingAntworten.gaming!, spiele: ['cs2' as const] } }
    expect(bewerte(ok(a).setup, welt).restCent).toBeGreaterThan(euro(2000))
  })

  test('höhere Ansprüche führen zu einer stärkeren Grafikkarte', () => {
    const karte = (aufloesung: 'fhd' | 'uhd') =>
      daten(ok({ ...gamingAntworten, budgetCent: euro(3500), gaming: { spiele: ['cyberpunk'], aufloesung, zielFps: 60, grafik: 'hoch' } }).setup, 'grafikkarte')!.vramGb as number
    expect(karte('uhd')).toBeGreaterThan(karte('fhd'))
  })

  test('WLAN gewünscht: Das Mainboard hat es', () => {
    expect(daten(ok({ ...gamingAntworten, vorlieben: { ...gamingAntworten.vorlieben, wlan: true } }).setup, 'mainboard')).toMatchObject({ wlan: true })
  })

  test('was nicht lieferbar ist oder keinen Preis hat, wird nicht empfohlen', () => {
    const sperre = (id: string, p: Partial<Produkt>) => ({ ...welt, katalog: katalog.map((x) => (x.id === id ? ({ ...x, ...p } as Produkt) : x)) })
    const vorher = produkt(ok(officeAntworten).setup, 'monitor')!
    for (const p of [{ preis: null }, { preis: { ...vorher.preis!, lieferbar: false } }]) {
      expect(produkt(ok(officeAntworten, sperre(vorher.id, p)).setup, 'monitor')?.id).not.toBe(vorher.id)
    }
  })

  test('jedes Teil bekommt genau einen begründenden Satz', () => {
    for (const p of ok(raster.at(-1)![1]).setup.positionen) expect(p.begruendung).toMatch(/^[A-ZÄÖÜ0-9].{15,}[.]$/)
  })
})

describe('Vorhandene Teile', () => {
  const am4 = leeresProdukt('cpu', 'Mein Ryzen 5 5600', { sockel: 'AM4', ramTypen: ['DDR4'], tdpW: 65, kerne: 6, grafik: false, kuehlerDabei: true, chip: 'ryzen-5-5600' })

  test('kosten nichts und bestimmen, was dazu passt', () => {
    const { setup } = ok({ ...gamingAntworten, vorhanden: [am4] })
    expect(setup.positionen.find((p) => p.kategorie === 'cpu')).toMatchObject({ status: 'habe', teil: { art: 'eigen' } })
    expect(daten(setup, 'mainboard')).toMatchObject({ sockel: 'AM4' })
    const ohne = bewerte(ok(gamingAntworten).setup, welt).preisCent
    expect(bewerte(setup, welt).preisCent).toBeLessThan(ohne)
  })

  test('ist alles schon da, kostet das Setup nichts', () => {
    const e = ok({ ...officeAntworten, umfang: ['maus'], vorhanden: [leeresProdukt('maus', 'Meine Maus')] })
    expect(bewerte(e.setup, welt)).toMatchObject({ preisCent: 0, restCent: officeAntworten.budgetCent })
  })

  test('passt ein vorhandenes Teil zu nichts im Katalog, wird es beim Namen genannt', () => {
    const alt = leeresProdukt('cpu', 'Mein alter Core i7', { sockel: 'LGA1155', ramTypen: ['DDR4'] })
    const e = empfehle({ ...gamingAntworten, vorhanden: [alt] }, welt)
    expect(e.art).toBe('unmoeglich')
    expect(e.art === 'unmoeglich' && e.erklaerung).toContain('Mein alter Core i7')
  })

  test('unbekannte Eckdaten führen zu "nicht prüfbar", nicht zu "passt"', () => {
    const { setup } = ok({ ...gamingAntworten, vorhanden: [leeresProdukt('gehaeuse', 'Mein Gehäuse')] })
    expect(bewerte(setup, welt).pruefungen.find((p) => p.regel === 'kartenlaenge')?.ergebnis).toBe('nicht-pruefbar')
  })
})

describe('Budget reicht nicht', () => {
  const a: Antworten = { ...gamingAntworten, budgetCent: euro(1000), umfang: ['pc', 'monitor', 'headset', 'betriebssystem'] }

  test('nennt Fehlbetrag und was man streichen kann, das Wirksamste zuerst', () => {
    const e = empfehle(a, welt)
    if (e.art !== 'zu-teuer') throw new Error(e.art)
    expect(e.fehltCent).toBeGreaterThan(0)
    expect(e.streichungen.length).toBeGreaterThan(1)
    const ersparnis = e.streichungen.map((s) => s.ersparnisCent)
    expect(ersparnis).toEqual(ersparnis.toSorted((x, y) => y - x))
    expect(e.streichungen.map((s) => s.text).join()).toContain('Windows')
  })

  test('jede Streichung spart wirklich so viel wie angegeben', () => {
    const e = empfehle(a, welt)
    if (e.art !== 'zu-teuer') throw new Error(e.art)
    for (const s of e.streichungen) {
      const neu = empfehle(s.antworten, welt)
      if (s.reicht) expect(neu.art).toBe('ok')
      else expect(neu).toMatchObject({ art: 'zu-teuer', fehltCent: e.fehltCent - s.ersparnisCent })
    }
  })
})

describe('günstiger und stärker', () => {
  const start = ok({ ...gamingAntworten, budgetCent: euro(1700), gaming: { spiele: ['cyberpunk'], aufloesung: 'wqhd', zielFps: 100, grafik: 'hoch' } }).setup
  const preis = (s: Setup) => bewerte(s, welt).preisCent

  test('günstiger senkt den Preis Schritt für Schritt, bis nichts mehr geht, und bleibt kompatibel', () => {
    let setup = start
    for (let i = 0; i < 40; i++) {
      const schritt = guenstiger(setup, welt)
      if (!schritt) return expect(i).toBeGreaterThan(0)
      expect(preis(schritt.setup)).toBeLessThan(preis(setup))
      expect(schritt.aenderungen.length).toBeGreaterThan(0)
      expect(bewerte(schritt.setup, welt).pruefungen.filter((p) => p.ergebnis !== 'ok')).toEqual([])
      setup = schritt.setup
    }
    throw new Error('hört nicht auf')
  })

  test('stärker erhöht die Leistung, bis nichts mehr geht, und bleibt kompatibel', () => {
    let setup = start
    for (let i = 0; i < 40; i++) {
      const schritt = staerker(setup, welt)
      if (!schritt) return expect(i).toBeGreaterThan(0)
      expect(preis(schritt.setup)).toBeGreaterThan(preis(setup))
      expect(bewerte(schritt.setup, welt).pruefungen.filter((p) => p.ergebnis !== 'ok')).toEqual([])
      setup = schritt.setup
    }
    throw new Error('hört nicht auf')
  })

  test('festgelegte und vorhandene Teile bleiben, wie sie sind', () => {
    const fest = { ...start, positionen: start.positionen.map((p) => (p.id === 'grafikkarte' ? { ...p, fixiert: true } : p)) }
    for (const richtung of [guenstiger, staerker]) {
      let setup: Setup = fest
      for (let schritt = richtung(setup, welt); schritt; schritt = richtung(setup, welt)) setup = schritt.setup
      expect(setup.positionen.find((p) => p.id === 'grafikkarte')).toEqual(fest.positionen.find((p) => p.id === 'grafikkarte'))
    }
  })
})

describe('ehrliche Rückmeldung', () => {
  const g = (spiele: ('cs2' | 'cyberpunk')[], zielFps: number): Antworten => ({
    ...gamingAntworten, budgetCent: euro(2500), gaming: { spiele, aufloesung: 'wqhd', zielFps, grafik: 'hoch' },
  })
  const ziel = (a: Antworten) => bewerte(ok(a).setup, welt).fps[0]!

  test('das Ziel gilt nur als erreicht, wenn der ganze Bereich darüber liegt', () => {
    expect(ziel(g(['cs2'], 60))).toMatchObject({ ziel: 'erreicht' })
    // Geschätzt 85 bis 110 FPS: 100 liegt mittendrin
    expect(ziel(g(['cyberpunk'], 100))).toMatchObject({ ziel: 'moeglich' })
    expect(ziel(g(['cyberpunk'], 240))).toMatchObject({ ziel: 'verfehlt' })
  })

  const wunsch = (vorlieben: Partial<Antworten['vorlieben']>, wort: string) =>
    bewerte(ok({ ...gamingAntworten, budgetCent: euro(2000), vorlieben: { ...gamingAntworten.vorlieben, ...vorlieben } }).setup, welt).wuensche.find((w) => w.text.includes(wort))

  test('klein: Das kleinste Gehäuse erfüllt den Wunsch', () => {
    expect(wunsch({ klein: true }, 'Liter')).toMatchObject({ erfuellt: true })
  })

  test('klein ohne RGB: nennt das kleinere Gehäuse und warum es nicht gewählt wurde', () => {
    const w = wunsch({ klein: true, rgb: 'nein' }, 'Liter')
    expect(w?.erfuellt).toBe(false)
    expect(w?.text).toContain('Elite 350')
    expect(w?.text).toContain('RGB')
  })

  test('klein mit langer Karte: sagt, dass die Teile nicht ins kleinere passen', () => {
    const a = { ...gamingAntworten, budgetCent: euro(4000), gaming: { spiele: ['cyberpunk' as const], aufloesung: 'uhd' as const, zielFps: 60, grafik: 'hoch' as const }, vorlieben: { ...gamingAntworten.vorlieben, klein: true } }
    expect(bewerte(ok(a).setup, welt).wuensche[0]?.text).toContain('passen die Teile nicht hinein')
  })
})
