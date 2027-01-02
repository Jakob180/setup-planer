import { describe, expect, test } from 'vitest'
import { katalog } from '../src/katalog'
import { fpsTabellen } from '../src/fps-daten'
import { leeresSetup, setze } from '../src/logik/bauen'
import { leeresProdukt, type Kategorie, type Produkt } from '../src/logik/modell'
import { merkmaleVon, neupreis, neupreise, type Angebot, type Markt } from '../src/logik/vergleichspreis'

const welt = { katalog, fps: fpsTabellen }
const teil = (kategorie: Kategorie, name: string, daten: object = {}): Produkt => ({ ...leeresProdukt(kategorie, name, daten), id: `opendb-${kategorie}` }) as Produkt
const angebot = (nr: string, euro: number, merkmale: Angebot['merkmale']): Angebot => ({ nr, name: `Teil ${nr}`, cent: euro * 100, merkmale })
const markt = (angebote: Record<string, Angebot[]>, genau: Record<string, { nr: string; cent: number }> = {}): Markt =>
  Object.fromEntries(Object.entries(angebote).map(([k, liste]) => [k, { datum: '2027-01-02', liste, genau }]))
const nr = (p: Produkt, m: Markt) => neupreis(p, m, fpsTabellen)?.url.split('/').at(-1)

describe('Merkmale aus dem Namen', () => {
  test.each([
    ['B550 GAMING X V2 DDR4 ATX', 'B550'], ['B450M Steel Legend', 'B450'], ['ROG STRIX B650E-I GAMING WIFI', 'B650E'], ['ROG STRIX Z790-E GAMING', 'Z790'],
    ['A620I AX', 'A620'], ['X570S AORUS MASTER', 'X570'], ['Z97-A', 'Z97'], ['MAG TOMAHAWK MAX', null],
  ])('Mainboard %s', (name, chipsatz) => expect(merkmaleVon(teil('mainboard', name))).toMatchObject({ chipsatz }))

  test('SSD: die PCIe-Generation', () => {
    expect(merkmaleVon(teil('ssd', 'Edge Gen5 w/ Heatsink 1TB SSD M.2-2280 PCIe 5.0 X4 NVMe', { anschluss: 'm2-pcie', gb: 1000 }))).toEqual({ anschluss: 'm2-pcie', gb: 1000, pcie: 5 })
    expect(merkmaleVon(teil('ssd', 'SU800', { anschluss: 'sata', gb: 2000 }))).toEqual({ anschluss: 'sata', gb: 2000, pcie: null })
  })

  test('Netzteil: die 80-PLUS-Stufe als Zahl', () => {
    const stufe = (effizienz: string | null) => merkmaleVon(teil('netzteil', 'x', { watt: 650, effizienz }))
    expect([null, '80 PLUS', '80 PLUS Bronze', '80 PLUS Gold', '80 PLUS Titanium'].map((e) => (stufe(e) as { stufe: number | null }).stufe)).toEqual([null, 0, 1, 3, 5])
  })

  test('ein Gehäuse lässt sich nicht vergleichen', () => expect(merkmaleVon(teil('gehaeuse', 'Ventum 200 Air'))).toBeNull())
})

describe('vergleichbares neues Teil', () => {
  const cpu = (chip: string | null, sockel: string, kerne: number) => ({ chip, sockel, kerne })
  const am4 = teil('cpu', 'Ryzen 5 5600X', { chip: 'ryzen-5-5600x', sockel: 'AM4', kerne: 6 })

  test('Prozessor: der günstigste, der im selben Sockel fast gleich schnell ist', () => {
    const m = markt({ cpu: [angebot('1', 107, cpu(null, 'AM4', 6)), angebot('2', 149, cpu('ryzen-5-5600', 'AM4', 6)), angebot('3', 90, cpu('ryzen-5-3600', 'AM4', 6)), angebot('4', 120, cpu('core-i5-12400', 'LGA1700', 6))] })
    expect(nr(am4, m)).toBe('2')
    expect(neupreis(am4, m, fpsTabellen)).toMatchObject({ art: 'vergleichbar', cent: 14900, name: 'Teil 2', datum: '2027-01-02' })
  })

  test('Prozessor: gibt es im Sockel nichts mehr, zählt jeder Sockel', () =>
    expect(nr(teil('cpu', 'i7-8700K', { chip: 'core-i7-8700k', sockel: 'LGA1151-v2', kerne: 6 }), markt({ cpu: [angebot('2', 149, cpu('ryzen-5-5600', 'AM4', 6)), angebot('5', 400, cpu('ryzen-7-9800x3d', 'AM5', 8))] }))).toBe('2'))

  test('Prozessor ohne Messwerte: gleicher Sockel, gleich viele Kerne', () => {
    const alt = teil('cpu', 'Ryzen 5 4500', { sockel: 'AM4', kerne: 6 })
    expect(nr(alt, markt({ cpu: [angebot('1', 107, cpu(null, 'AM4', 6)), angebot('2', 80, cpu(null, 'AM4', 4)), angebot('3', 70, cpu(null, 'AM5', 6))] }))).toBe('1')
  })

  test('Grafikkarte: nach Leistung, ohne Messwerte gar nicht', () => {
    const m = markt({ grafikkarte: [angebot('1', 250, { chip: 'rtx-5050' }), angebot('2', 399, { chip: 'rtx-5060' }), angebot('3', 949, { chip: 'rtx-5070' })] })
    expect(nr(teil('grafikkarte', 'RX 6700 XT', { chip: 'rx-6700-xt' }), m)).toBe('2')
    expect(neupreis(teil('grafikkarte', 'GTX 1060'), m, fpsTabellen)).toBeNull()
  })

  test('RAM: gleiche Art und Größe, am liebsten gleich viele Riegel', () => {
    const ram = (typ: string, gb: number, module: number) => ({ typ, gb, module })
    const liste = [angebot('1', 60, ram('DDR4', 16, 1)), angebot('2', 90, ram('DDR4', 16, 2)), angebot('3', 50, ram('DDR5', 16, 2)), angebot('4', 40, ram('DDR4', 8, 2))]
    const meiner = teil('ram', 'Vengeance', { typ: 'DDR4', module: 2, gbProModul: 8, gbGesamt: 16 })
    expect(nr(meiner, markt({ ram: liste }))).toBe('2')
    expect(nr(meiner, markt({ ram: liste.filter((a) => a.nr !== '2') }))).toBe('1')
  })

  test('SSD: 960 GB gelten wie 1 TB, langsamere Generationen nur zur Not', () => {
    const ssd = (gb: number, pcie: number | null, anschluss = 'm2-pcie') => ({ anschluss, gb, pcie })
    const liste = [angebot('1', 100, ssd(1000, 4)), angebot('2', 180, ssd(1000, 5)), angebot('3', 60, ssd(500, 5)), angebot('4', 70, ssd(1000, null, 'sata'))]
    const gen5 = teil('ssd', 'Edge PCIe 5.0', { anschluss: 'm2-pcie', gb: 960 })
    expect(nr(gen5, markt({ ssd: liste }))).toBe('2')
    expect(nr(gen5, markt({ ssd: [liste[0]!] }))).toBe('1')
    expect(nr(teil('ssd', 'NV2 PCIe 3.0', { anschluss: 'm2-pcie', gb: 1000 }), markt({ ssd: liste }))).toBe('1')
  })

  test('Mainboard: Chipsatz und Format vor Sockel', () => {
    const brett = (chipsatz: string, format: string, ramTyp: string | null = 'DDR4', sockel = 'AM4') => ({ chipsatz, format, ramTyp, sockel })
    const liste = [angebot('1', 55, brett('A520', 'µATX')), angebot('2', 80, brett('B550', 'µATX')), angebot('3', 110, brett('B550', 'ATX')), angebot('4', 50, brett('B650', 'ATX', 'DDR5', 'AM5'))]
    const b550 = teil('mainboard', 'B550 GAMING X V2', { sockel: 'AM4', ramTyp: 'DDR4', format: 'ATX' })
    expect(nr(b550, markt({ mainboard: liste }))).toBe('3')
    expect(nr(b550, markt({ mainboard: liste.slice(0, 2) }))).toBe('2')
    expect(nr(teil('mainboard', 'B450M', { sockel: 'AM4', ramTyp: 'DDR4', format: 'µATX' }), markt({ mainboard: liste }))).toBe('1')
  })

  test('Mainboard: B760 gibt es für DDR4 und DDR5', () => {
    const liste = [angebot('1', 90, { chipsatz: 'B760', format: 'ATX', ramTyp: 'DDR5', sockel: 'LGA1700' }), angebot('2', 120, { chipsatz: 'B760', format: 'ATX', ramTyp: 'DDR4', sockel: 'LGA1700' })]
    expect(nr(teil('mainboard', 'B760 D4', { sockel: 'LGA1700', ramTyp: 'DDR4', format: 'ATX' }), markt({ mainboard: liste }))).toBe('2')
  })

  test('Netzteil: mindestens so stark und so sparsam, gleiche Bauform', () => {
    const netz = (watt: number, stufe: number, format = 'ATX') => ({ watt, stufe, format })
    const liste = [angebot('1', 50, netz(650, 0)), angebot('2', 65, netz(650, 1)), angebot('3', 60, netz(750, 1)), angebot('4', 40, netz(550, 3)), angebot('5', 45, netz(650, 3, 'SFX'))]
    const meins = teil('netzteil', 'System Power 10', { watt: 650, format: 'ATX', effizienz: '80 PLUS Bronze' })
    expect(nr(meins, markt({ netzteil: liste }))).toBe('3')
    expect(nr(meins, markt({ netzteil: [liste[0]!] }))).toBe('1')
  })

  test('Monitor: Größe, Auflösung und mindestens so viel Hertz', () => {
    const bild = (zoll: number, aufloesung: string, hz: number | null) => ({ zoll, aufloesung, hz })
    const liste = [angebot('1', 90, bild(27, 'fhd', 180)), angebot('2', 149, bild(27, 'wqhd', 180)), angebot('3', 120, bild(27, 'wqhd', 100)), angebot('4', 130, bild(32, 'wqhd', 180)), angebot('5', 100, bild(27, 'wqhd', null))]
    expect(nr(teil('monitor', 'x', { zoll: 27, aufloesung: 'wqhd', hz: 165 }), markt({ monitor: liste }))).toBe('2')
    expect(neupreis(teil('monitor', 'x', { zoll: 27, aufloesung: 'wqhd' }), markt({ monitor: liste }), fpsTabellen)).toBeNull()
  })

  test('fehlt das Wichtigste, gibt es keinen Vergleich', () => {
    expect(neupreis(teil('ram', 'x', { typ: 'DDR4' }), markt({ ram: [angebot('1', 9, { typ: 'DDR4', gb: null, module: null })] }), fpsTabellen)).toBeNull()
    expect(neupreis(teil('netzteil', 'x'), markt({ netzteil: [angebot('1', 9, { watt: 500, stufe: 1, format: 'ATX' })] }), fpsTabellen)).toBeNull()
  })
})

describe('genau dieses Teil', () => {
  const gehaeuse = { ...teil('gehaeuse', 'Ventum 200 Air'), id: 'opendb-cb1c3f96', hersteller: 'ENDORFY' } as Produkt

  test('sein Preis geht vor', () =>
    expect(neupreis(gehaeuse, markt({ gehaeuse: [] }, { cb1c3f96: { nr: '1878233', cent: 7490 } }), fpsTabellen))
      .toEqual({ art: 'genau', cent: 7490, name: null, url: 'https://www.alternate.at/html/product/1878233', datum: '2027-01-02' }))

  test('umbenannt ist es nicht mehr dieses Teil', () =>
    expect(neupreis({ ...gehaeuse, hersteller: '', modell: 'Mein Karton' } as Produkt, markt({ gehaeuse: [] }, { cb1c3f96: { nr: '1', cent: 7490 } }), fpsTabellen)).toBeNull())

  test('Gehäuse ohne Treffer bekommen keinen Preis', () => expect(neupreis(gehaeuse, markt({ gehaeuse: [] }), fpsTabellen)).toBeNull())

  test('im Katalog gilt der Katalogpreis, auch ohne Marktdaten', () => {
    const maus = katalog.find((p) => p.kategorie === 'maus')!
    expect(neupreis(maus, null, fpsTabellen)).toMatchObject({ art: 'katalog', cent: maus.preis!.cent, url: maus.preis!.url })
  })

  test('ein selbst eingetragener Preis ist kein Neupreis', () =>
    expect(neupreis({ ...teil('maus', 'x'), preis: { cent: 1000, datum: '2027-01-01', haendler: null, url: null, lieferbar: null } } as Produkt, null, fpsTabellen)).toBeNull())
})

describe('Summe', () => {
  test('rechnet Stückzahlen mit und zählt, was fehlt', () => {
    const m = markt({ ram: [angebot('1', 50, { typ: 'DDR4', gb: 16, module: 2 })] })
    let s = setze(leeresSetup('x', 'x'), { kategorie: 'ram', teil: { art: 'eigen', produkt: teil('ram', 'x', { typ: 'DDR4', module: 2, gbGesamt: 16 }) }, menge: 2 }, welt)
    s = setze(s, { kategorie: 'gehaeuse', teil: { art: 'eigen', produkt: teil('gehaeuse', 'y') } }, welt)
    expect(neupreise(s, m, welt)).toMatchObject({ summeCent: 10000, mit: 1, ohne: 1 })
  })

  test('der Stand ist der älteste Preis, der in der Summe steckt', () => {
    const m = markt({ ram: [angebot('1', 50, { typ: 'DDR4', gb: 16, module: 2 })], festplatte: [angebot('2', 90, { gb: 4000 })], webcam: [] })
    m.ram!.datum = '2026-12-30'
    m.webcam!.datum = '2026-01-01'
    let s = setze(leeresSetup('x', 'x'), { kategorie: 'ram', teil: { art: 'eigen', produkt: teil('ram', 'x', { typ: 'DDR4', module: 2, gbGesamt: 16 }) } }, welt)
    s = setze(s, { kategorie: 'festplatte', teil: { art: 'eigen', produkt: teil('festplatte', 'y', { gb: 4000 }) } }, welt)
    expect(neupreise(s, m, welt).stand).toBe('2026-12-30')
    expect(neupreise(leeresSetup('x', 'x'), m, welt).stand).toBeNull()
  })
})
