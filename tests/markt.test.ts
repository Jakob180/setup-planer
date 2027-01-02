import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { marktSchema, type Markt } from '../src/logik/vergleichspreis'
import { ABTEILUNGEN, deute } from '../werkzeuge/markt/deute'
import { genaueTreffer, type Suchteil } from '../werkzeuge/markt/genau'
import { liesListe, seitenZahl, type Eintrag } from '../werkzeuge/markt/liste'
import { guenstigste } from '../werkzeuge/markt/waehle'
import { alsDatei, fasseZusammen } from '../werkzeuge/markt/zusammen'

/** So sieht ein Kasten auf der Übersichtsseite aus, auf das Nötige gekürzt. */
const kasten = ({ nr = '100112864', firma = 'be quiet!', titel = ' POWER ZONE 2 850W, PC-Netzteil', zusatz = 'schwarz, 850 Watt', daten = ['Leistung: 850 Watt', 'Feature: Kabel-Management, 80 PLUS Platinum'], preis = '<span class="price ">€ 131,90</span>', status = 'GREEN' } = {}) => `
  <a href="/be-quiet/Ding/html/product/${nr}" class="card align-content-center productBox boxCounter   " data-key="hash">
    <img alt="be quiet! POWER ZONE" /><div class="product-name font-weight-bold"><span>${firma}</span>${titel}</div>
    <div class="col-12 pb-1"><span class="product-name-sub">${zusatz}</span></div>
    <ul class="product-bullet-list">${daten.map((d) => `<li>${d}</li>`).join('\n')}</ul>
    <div class="col-auto">${preis}</div><span style="color:var(--availability-${status});">Sofort verfügbar</span>
  </a>`

describe('Übersichtsseite lesen', () => {
  test('ein gewöhnliches Angebot', () =>
    expect(liesListe(kasten())).toEqual([{
      nr: '100112864', hersteller: 'be quiet!', name: 'POWER ZONE 2 850W', art: 'PC-Netzteil', zusatz: 'schwarz, 850 Watt',
      daten: { Leistung: '850 Watt', Feature: 'Kabel-Management, 80 PLUS Platinum' }, cent: 13190, sofort: true, gebraucht: false,
    }]))

  test('Zeichen, Markenzeichen und Tausenderpunkte', () =>
    expect(liesListe(kasten({ firma: 'AMD', titel: ' Ryzen&trade; 9 &quot;X&#34;, Prozessor', preis: '<span class="price ">€ 1.580,00</span>' }))[0]).toMatchObject({ name: 'Ryzen 9 "X"', art: 'Prozessor', cent: 158000 }))

  test('bei einer Aktion gilt der neue Preis, nicht der durchgestrichene', () =>
    expect(liesListe(kasten({ preis: '<span class=" line-through">€ 139,90</span><span class="price ">€ 129,90</span>' }))[0]!.cent).toBe(12990))

  test('Generalüberholtes und Nichtlagerndes wird erkannt', () => {
    expect(liesListe(kasten({ titel: ' RTX 3080 Generalüberholt, Grafikkarte' }))[0]!.gebraucht).toBe(true)
    expect(liesListe(kasten({ status: 'ORANGE' }))[0]!.sofort).toBe(false)
  })

  test('ohne Preis oder Namen zählt ein Kasten nicht', () => expect(liesListe(kasten({ preis: '' }) + '<a href="/x/html/product/1" class="card productBox">€ 5,00</a>')).toEqual([]))

  test('Zahl der Seiten', () => {
    expect(seitenZahl('<a href="/CPUs?page=2">2</a> <a href="/CPUs?listing=1&amp;page=7">7</a>')).toBe(7)
    expect(seitenZahl('')).toBe(1)
  })
})

const eintrag = (e: Partial<Eintrag>): Eintrag => ({ nr: '1', hersteller: 'X', name: '', art: '', zusatz: '', daten: {}, cent: 10000, sofort: true, gebraucht: false, ...e })

describe('Angebot deuten', () => {
  test.each([
    ['cpu', { hersteller: 'AMD', name: 'Ryzen 5 5600', daten: { Kerne: '6 Kerne', Sockel: 'AM4' } }, { chip: 'ryzen-5-5600', sockel: 'AM4', kerne: 6 }],
    ['cpu', { hersteller: 'Intel', name: 'Core i5-14400F', daten: { Kerne: '10 Kerne', Sockel: '1700' } }, { chip: 'core-i5-14400', sockel: 'LGA1700', kerne: 10 }],
    ['grafikkarte', { daten: { Grafikchip: 'NVIDIA GeForce RTX 5060 Ti', Speicher: '8 GB (GDDR7, 128 Bit)' } }, { chip: 'rtx-5060-ti-8gb' }],
    ['grafikkarte', { daten: { Grafikchip: 'NVIDIA GeForce GT 710', Speicher: '2 GB' } }, null],
    ['ram', { name: 'DIMM 16 GB DDR4-3200 (2x 8 GB) Dual-Kit', daten: { 'Kapazität': '16 GB (2x 8 GB)', Standard: 'DDR4-3200 (PC4-25600)' } }, { typ: 'DDR4', gb: 16, module: 2 }],
    ['ram', { name: 'SO-DIMM 16 GB DDR4-3200', daten: { 'Kapazität': '16 GB (1x 16 GB)', Standard: 'DDR4-3200' } }, null],
    ['ram', { name: 'DIMM 16 GB DDR4-3200 ECC', daten: { 'Kapazität': '16 GB (1x 16 GB)', Standard: 'DDR4-3200' } }, null],
    ['ssd', { name: 'NV3 1 TB', zusatz: 'PCIe 4.0 x4, NVMe, M.2 2280', daten: { 'Kapazität': '1 TB' } }, { anschluss: 'm2-pcie', gb: 1000, pcie: 4 }],
    ['ssd', { name: '870 EVO 500 GB', zusatz: 'SATA 6 Gb/s, 2,5", intern', daten: { 'Kapazität': '500 GB' } }, { anschluss: 'sata', gb: 500, pcie: null }],
    ['mainboard', { name: 'TUF GAMING B760-PLUS WIFI D4', daten: { Formfaktor: 'ATX', Sockel: '1700', Chipsatz: 'Intel B760' } }, { sockel: 'LGA1700', ramTyp: 'DDR4', chipsatz: 'B760', format: 'ATX' }],
    ['mainboard', { name: 'H610M S2H', daten: { Formfaktor: 'Micro-ATX', Sockel: '1700', Chipsatz: 'Intel H610' } }, { sockel: 'LGA1700', ramTyp: null, chipsatz: 'H610', format: 'µATX' }],
    ['netzteil', { name: 'SF750', zusatz: 'schwarz, SFX', daten: { Leistung: '750 Watt', Feature: 'Aktiv-PFC, 80 PLUS Platinum' } }, { watt: 750, format: 'SFX', stufe: 4 }],
    ['monitor', { zusatz: '68.5 cm (27 Zoll), QHD, 200Hz Panel', daten: { 'Sichtbares Bild': '68,5 cm (27 Zoll)', 'Auflösung': '2560 x 1440 Pixel' } }, { zoll: 27, aufloesung: 'wqhd', hz: 200 }],
    ['monitor', { daten: { 'Sichtbares Bild': '86,4 cm (34 Zoll)', 'Auflösung': '3440 x 1440 Pixel' } }, null],
    ['festplatte', { zusatz: 'SATA 6 Gb/s, 3,5"', daten: { 'Kapazität': '4 TB' } }, { gb: 4000 }],
    ['gehaeuse', { name: 'Ventum 200 Air' }, null],
  ] as const)('%s %o', (kategorie, e, soll) => expect(deute(kategorie, eintrag(e as Partial<Eintrag>))).toEqual(soll))
})

describe('genau dasselbe Teil', () => {
  const teil = (hersteller: string, modell: string, farbe: string | null = null, daten: Suchteil['daten'] = {}): Suchteil => ({ id: 't', hersteller, modell, farbe, daten })
  const trifft = (kategorie: Parameters<typeof genaueTreffer>[0], t: Suchteil, ...e: Partial<Eintrag>[]) => genaueTreffer(kategorie, [t], e.map(eintrag)).get('t')?.nr

  test('Beschreibungen zählen nicht, das Modell schon', () => {
    const t = teil('ENDORFY', 'Ventum 200 Air ATX Mid Tower Black with Tempered Glass Side Panel', 'schwarz')
    const shop = [{ nr: '1', hersteller: 'ENDORFY', name: 'Ventum 200 ARGB', zusatz: 'schwarz, Seitenteil aus Tempered Glass' }, { nr: '2', hersteller: 'ENDORFY', name: 'Ventum 200 Air', zusatz: 'schwarz, Seitenteil aus Tempered Glass' }, { nr: '3', hersteller: 'ENDORFY', name: 'Ventum 400 Air', zusatz: 'schwarz' }]
    expect(trifft('gehaeuse', t, ...shop)).toBe('2')
    expect(trifft('gehaeuse', t, shop[0]!, shop[2]!)).toBeUndefined()
  })

  test('die Firma muss stimmen, die Schreibweise nicht', () => {
    expect(trifft('maus', teil('Logitech', 'G502 HERO Wired Optical Mouse - Black'), { hersteller: 'Logitech Gaming', name: 'G502 HERO', zusatz: 'schwarz' })).toBe('1')
    expect(trifft('maus', teil('Logitech', 'G502 HERO'), { hersteller: 'Razer', name: 'G502 HERO' })).toBeUndefined()
  })

  test('die Farbe muss passen', () => {
    const weiss = teil('MSI', 'GeForce RTX 5070 12G GAMING TRIO OC WHITE GDDR7', 'weiß')
    const name = 'GeForce RTX 5070 12G GAMING TRIO OC'
    expect(trifft('grafikkarte', weiss, { hersteller: 'MSI', name })).toBeUndefined()
    expect(trifft('grafikkarte', weiss, { hersteller: 'MSI', name, zusatz: 'schwarz' })).toBeUndefined()
    expect(trifft('grafikkarte', weiss, { hersteller: 'MSI', name: `${name} WHITE` })).toBe('1')
  })

  test('widersprechen sich die Eckdaten, ist es ein anderes Teil', () => {
    const brett = { hersteller: 'MSI', name: 'B760 GAMING PLUS WIFI DDR4', daten: { Sockel: '1700', Chipsatz: 'Intel B760', Formfaktor: 'ATX' } }
    expect(trifft('mainboard', teil('MSI', 'B760 GAMING PLUS WIFI LGA1700 DDR4 ATX', null, { sockel: 'LGA1700', ramTyp: 'DDR4' }), brett)).toBe('1')
    expect(trifft('mainboard', teil('MSI', 'B760 GAMING PLUS WIFI LGA1700 DDR5 ATX', null, { sockel: 'LGA1700', ramTyp: 'DDR5' }), brett)).toBeUndefined()
    // Steht im Shop nicht, welcher RAM passt, wissen wir nicht, welches der beiden es ist.
    expect(trifft('mainboard', teil('MSI', 'B760 GAMING PLUS WIFI', null, { ramTyp: 'DDR5' }), { ...brett, name: 'B760 GAMING PLUS WIFI' })).toBeUndefined()
  })

  test('ein Wort, das sonst nur beschreibt, kann zum Modell gehören', () => {
    const nein = (kategorie: Parameters<typeof genaueTreffer>[0], hersteller: string, modell: string, name: string) => expect(trifft(kategorie, teil(hersteller, modell), { hersteller, name }), modell).toBeUndefined()
    nein('gehaeuse', 'AeroCool', 'Cylon Mini Micro ATX Mini Tower', 'Cylon')
    nein('gehaeuse', 'Fractal Design', 'Meshify 2 ATX Mid Tower', 'Meshify 3')
    nein('webcam', 'Elgato', 'Facecam', 'Facecam Pro')
    nein('netzteil', 'Seasonic', 'FOCUS 850W 80+ Gold', 'FOCUS PLUS 850W')
    nein('headset', 'SteelSeries', 'Arctis Nova 7 Wireless Gaming Headset', 'Arctis Nova 7 Wireless Gen 2')
    nein('mainboard', 'Gigabyte', 'B760M GAMING X DDR4 Micro ATX', 'B760M GAMING X DDR4 GEN5')
    nein('ssd', 'Sabrent', 'Rocket 5 1TB M.2-2280 PCIe 5.0 X4 NVMe', 'Rocket 4 1 TB')
    expect(trifft('gehaeuse', teil('AeroCool', 'Cylon Mini Micro ATX Mini Tower'), { hersteller: 'Aerocool', name: 'Cylon Mini' })).toBe('1')
    expect(trifft('ssd', teil('Sabrent', 'Rocket 5 1TB M.2-2280 PCIe 5.0 X4 NVMe'), { hersteller: 'Sabrent', name: 'Rocket 5 1 TB' })).toBe('1')
    expect(trifft('netzteil', teil('Seasonic', 'FOCUS 850W 80 Plus Gold Certified ATX 3.1 Fully Modular'), { hersteller: 'Seasonic', name: 'FOCUS 850W' })).toBe('1')
  })

  test('eine kleine Festplatte ist nicht die große mit demselben Namen', () => {
    const t = teil('Seagate', 'BarraCuda 4TB HDD 5400RPM 3.5" SATA')
    expect(trifft('festplatte', t, { hersteller: 'Seagate', name: 'BarraCuda 4 TB', zusatz: 'SATA 6 Gb/s, 2,5"' })).toBeUndefined()
    expect(trifft('festplatte', t, { hersteller: 'Seagate', name: 'BarraCuda 4 TB', zusatz: 'SATA 6 Gb/s, 3,5"' })).toBe('1')
  })

  test('hat das Teil zwei Farben, müssen beide da sein', () =>
    expect(trifft('gehaeuse', teil('be quiet!', 'Silent Base 601 Black / Orange'), { hersteller: 'be quiet!', name: 'SILENT BASE 601 Black', zusatz: 'schwarz' })).toBeUndefined())

  test('gibt es mehrere, zählt das günstigste', () =>
    expect(trifft('cpu', teil('Intel', 'Core i3 14100'), { nr: '1', hersteller: 'Intel', name: 'Core i3-14100', cent: 12000 }, { nr: '2', hersteller: 'Intel', name: 'Core i3-14100', cent: 10890 })).toBe('2'))
})

describe('was gespeichert wird', () => {
  const ram = (nr: string, euro: number, gb = 16, rest: Partial<Eintrag> = {}) => eintrag({ nr, hersteller: 'Corsair', name: `DIMM ${gb} GB DDR4-3200`, cent: euro * 100, daten: { 'Kapazität': `${gb} GB (2x ${gb / 2} GB)`, Standard: 'DDR4-3200' }, ...rest })

  test('je Merkmalsgruppe das günstigste lieferbare Neuteil', () =>
    expect(guenstigste('ram', [ram('1', 90), ram('2', 80), ram('3', 70, 16, { sofort: false }), ram('4', 60, 16, { gebraucht: true }), ram('5', 150, 32)])).toEqual([
      { nr: '2', name: 'Corsair DIMM 16 GB DDR4-3200', cent: 8000, merkmale: { typ: 'DDR4', gb: 16, module: 2 } },
      { nr: '5', name: 'Corsair DIMM 32 GB DDR4-3200', cent: 15000, merkmale: { typ: 'DDR4', gb: 32, module: 2 } },
    ]))

  test('ein absurd niedriger Preis ist ein Fehler im Shop', () =>
    expect(guenstigste('ram', [ram('1', 90), ram('2', 80), ram('3', 85), ram('4', 1)]).map((a) => a.nr)).toEqual(['2']))

  test('ist in einer Gruppe nichts lagernd, zählt auch Bestellbares', () => expect(guenstigste('ram', [ram('3', 70, 16, { sofort: false })]).map((a) => a.nr)).toEqual(['3']))
})

describe('daten/markt.json', () => {
  const markt = marktSchema.parse(JSON.parse(readFileSync(new URL('../daten/markt.json', import.meta.url), 'utf8')))

  test('enthält jede Art, die wir abrufen', () => expect(Object.keys(markt).toSorted()).toEqual(ABTEILUNGEN.map((a) => a.kategorie).toSorted()))
  test('bei vergleichbaren Arten gibt es genug Auswahl', () => {
    for (const art of ['cpu', 'festplatte', 'grafikkarte', 'mainboard', 'monitor', 'netzteil', 'ram', 'ssd'] as const) expect(markt[art]!.liste.length, art).toBeGreaterThan(5)
  })
  test('genaue Treffer gibt es auch', () => expect(Object.values(markt).reduce((n, a) => n + Object.keys(a.genau).length, 0)).toBeGreaterThan(200))
})

describe('neuer Stand', () => {
  const maus = (n: number): Eintrag => eintrag({ nr: String(n), hersteller: 'Logitech', name: 'G502 HERO', art: 'Gaming-Maus', zusatz: 'schwarz', cent: 3499 })

  test('was geklappt hat, ist neu, der Rest bleibt mit altem Datum', () => {
    const alt: Markt = { webcam: { datum: '2027-01-01', liste: [], genau: { a: { nr: '9', cent: 100 } } } }
    const { markt, kaputt } = fasseZusammen([{ kategorie: 'maus', eintraege: [maus(1)] }, { kategorie: 'webcam', fehler: 'Status 500' }], alt, '2027-01-02')
    expect(markt.maus).toMatchObject({ datum: '2027-01-02', liste: [] })
    expect(Object.values(markt.maus!.genau)).toContainEqual({ nr: '1', cent: 3499 })
    expect(markt.webcam).toBe(alt.webcam)
    expect(kaputt).toContain('webcam')
    expect(kaputt).not.toContain('maus')
    expect(marktSchema.parse(JSON.parse(alsDatei(markt)))).toEqual(markt)
  })

  test('kommt plötzlich viel weniger, gilt der alte Stand weiter', () => {
    const alt: Markt = { maus: { datum: '2027-01-01', liste: [], genau: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`t${i}`, { nr: '1', cent: 100 }])) } }
    expect(fasseZusammen([{ kategorie: 'maus', eintraege: [maus(1)] }], alt, '2027-01-02').markt.maus).toBe(alt.maus)
    expect(fasseZusammen([{ kategorie: 'maus', eintraege: [] }], {}, '2027-01-02').markt.maus).toBeUndefined()
  })
})
