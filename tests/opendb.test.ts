import { gzipSync } from 'node:zlib'
import { describe, expect, test } from 'vitest'
import { leseTar } from '../werkzeuge/opendb/tar.ts'
import { uebersetze, type OpendbKategorie as Kategorie, type Rohteil } from '../werkzeuge/opendb/uebersetze.ts'

const roh = (name: string, hersteller: string, rest: Record<string, unknown> = {}, id = '12345678-0000-4000-8000-000000000000'): Rohteil =>
  ({ opendb_id: id, metadata: { name, manufacturer: hersteller }, ...rest })
const eins = (kategorie: Kategorie, r: Rohteil) => uebersetze(kategorie, [r])[0]
const daten = (kategorie: Kategorie, r: Rohteil) => eins(kategorie, r)?.daten

describe('Name und Hersteller', () => {
  test('der Hersteller steht nicht doppelt da', () => {
    expect(eins('maus', roh('Razer  Viper V3', 'Razer'))).toMatchObject({ id: 'opendb-12345678', hersteller: 'Razer', modell: 'Viper V3' })
    expect(eins('gehaeuse', roh('NZXT - H510 Flow', 'NZXT'))).toMatchObject({ hersteller: 'NZXT', modell: 'H510 Flow' })
    expect(eins('netzteil', roh('FOCUS GM-850', 'SeaSonic'))).toMatchObject({ hersteller: 'SeaSonic', modell: 'FOCUS GM-850' })
    expect(eins('ssd', roh('Kingston NV3 1TB', 'Kingston Technology', { storage_type: 'SSD', form_factor: 'M.2-2280', nvme: true }))).toMatchObject({ hersteller: 'Kingston', modell: 'NV3 1TB' })
    expect(eins('gehaeuse', roh('In Win A5', 'InWin'))).toMatchObject({ hersteller: 'InWin', modell: 'A5' })
  })

  test('verschiedene Schreibweisen eines Herstellers werden zur häufigsten', () => {
    const teile = uebersetze('maus', [roh('ASUS Eins', 'ASUS', {}, 'a1111111-0'), roh('Asus Zwei', 'Asus', {}, 'b1111111-0'), roh('ASUS Drei', 'ASUS', {}, 'c1111111-0')])
    expect(teile.map((t) => `${t.hersteller} ${t.modell}`)).toEqual(['ASUS Drei', 'ASUS Eins', 'ASUS Zwei'])
  })

  test('beginnt der Name mit einem anderen bekannten Hersteller, gilt der', () => {
    const karten = uebersetze('grafikkarte', [
      roh('Sapphire Pulse', 'Sapphire', {}, 'a1111111-0'), roh('Sapphire AMD Radeon RX 7800 XT', 'AMD', {}, 'b1111111-0'), roh('AMD Radeon RX 5700 XT', 'XFX', {}, 'c1111111-0'),
      roh('Sapphire Nitro', '', {}, 'd1111111-0'), roh('AMD Radeon VII', 'AMD', {}, 'e1111111-0'), roh('Sapphirella X', 'Neu', {}, 'f1111111-0'),
    ])
    expect(karten.map((k) => `${k.hersteller}: ${k.modell}`)).toEqual([
      'AMD: Radeon VII', 'Neu: Sapphirella X', 'Sapphire: AMD Radeon RX 7800 XT', 'Sapphire: Nitro', 'Sapphire: Pulse', 'XFX: AMD Radeon RX 5700 XT',
    ])
  })

  test('ohne Hersteller oder Namen bleibt das Teil weg oder der Hersteller leer', () => {
    expect(eins('maus', roh('', 'Razer'))).toBeUndefined()
    expect(eins('maus', { opendb_id: 'x2345678-0', metadata: { name: 'Namenlos' } })).toMatchObject({ hersteller: '', modell: 'Namenlos' })
  })

  test('sehr lange Namen werden an einer Wortgrenze gekürzt', () => {
    const modell = eins('maus', roh(`Razer ${'Wort '.repeat(40)}`, 'Razer'))!.modell
    expect(modell.length).toBeLessThanOrEqual(92)
    expect(modell).toMatch(/Wort …$/)
  })

  test('bei Gehäusen fällt die Aufzählung der USB-Buchsen weg', () => {
    const modell = (name: string) => eins('gehaeuse', roh(name, 'X'))!.modell
    expect(modell('Define R4 Black / Gray with Acrylic Side Panel and USB 3.2 Gen 1 Type-A, USB 2.0 Type-A')).toBe('Define R4 Black / Gray with Acrylic Side Panel')
    expect(modell('A5 Black Tempered Glass Side Panel, USB 3.2 Gen 2 Type-C')).toBe('A5 Black Tempered Glass Side Panel')
    expect(modell('Case mit USB-Hub')).toBe('Case mit USB-Hub')
  })
})

describe('Doppelte Einträge', () => {
  const karte = (tdp: number, length: number | null, id: string) => roh('MSI Karte', 'MSI', { chipset: 'GeForce X', memory: 8, tdp, length }, id)

  test('gleicher Name wird ein Teil, Lücken füllen sich gegenseitig', () => {
    const teile = uebersetze('grafikkarte', [karte(200, null, 'b0000000-0'), karte(200, 300, 'a0000000-0')])
    expect(teile).toHaveLength(1)
    expect(teile[0]).toMatchObject({ id: 'opendb-a0000000', daten: { verbrauchW: 200, laengeMm: 300 } })
  })

  test('widersprechen sie sich, bleibt der Wert leer', () => {
    expect(uebersetze('grafikkarte', [karte(200, 300, 'a0000000-0'), karte(200, 280, 'b0000000-0')])[0]!.daten).toMatchObject({ verbrauchW: 200, laengeMm: null })
    // Auch ein dritter Eintrag macht den Widerspruch nicht ungeschehen.
    expect(uebersetze('grafikkarte', [karte(200, 300, 'a0000000-0'), karte(200, 280, 'b0000000-0'), karte(200, 280, 'c0000000-0')])[0]!.daten).toMatchObject({ laengeMm: null })
  })

  test('zwei Teile mit derselben Kurzkennung fallen auf', () => {
    expect(() => uebersetze('maus', [roh('A', 'X', {}, 'a0000000-1'), roh('B', 'X', {}, 'a0000000-2')])).toThrow(/a0000000/)
  })
})

describe('Prozessor', () => {
  const cpu = (name: string, rest: Record<string, unknown> = {}) => roh(name, name.split(' ')[0]!, {
    socket: 'AM4', microarchitecture: 'Zen 3', cores: { total: 6 },
    specifications: { tdp: 65, ppt: 0, integratedGraphics: null, includesCooler: true, packaging: 'Boxed', memory: { types: ['DDR4'] } }, ...rest,
  })

  test('0 Watt heißt unbekannt, der Chip führt in die FPS-Tabellen', () => {
    expect(daten('cpu', cpu('AMD Ryzen 5 5600'))).toMatchObject({ chip: 'ryzen-5-5600', sockel: 'AM4', ramTypen: ['DDR4'], tdpW: 65, maxW: null, kerne: 6 })
    expect(daten('cpu', cpu('AMD Ryzen 5 5600G'))).toMatchObject({ chip: 'ryzen-5-5600g' })
    expect(daten('cpu', cpu('AMD Ryzen 5 5600GT'))).toMatchObject({ chip: null })
  })

  test('ob ein Kühler beiliegt, steht nur bei Tray-Ware fest', () => {
    expect(daten('cpu', cpu('AMD Ryzen 5 5600'))).toMatchObject({ kuehlerDabei: null })
    expect(eins('cpu', cpu('AMD Ryzen 5 5600 OEM/Tray'))).toMatchObject({ modell: 'Ryzen 5 5600 Tray', daten: { chip: 'ryzen-5-5600', kuehlerDabei: false } })
  })

  test('Grafikeinheit: der Name verrät, wenn sicher keine da ist', () => {
    const grafik = (name: string, model: string | null = null) => (daten('cpu', cpu(name, { specifications: { integratedGraphics: model && { model } } })) as { grafik: boolean | null }).grafik
    expect(grafik('Intel Core i5 12400', 'Intel UHD Graphics 730')).toBe(true)
    expect([grafik('Intel Core i5 12400F'), grafik('Intel Core i5 12600KF'), grafik('AMD Ryzen 5 5600'), grafik('AMD Ryzen 7 5800X3D'), grafik('AMD Ryzen 5 3600 OEM/Tray')]).toEqual([false, false, false, false, false])
    expect([grafik('AMD Ryzen 5 5600G'), grafik('Intel Core i5 12400'), grafik('AMD Athlon 3000G')]).toEqual([null, null, null])
  })

  test('LGA1151 gibt es in zwei Fassungen', () => {
    const i = (name: string, microarchitecture: string) => (daten('cpu', cpu(name, { socket: 'LGA 1151', microarchitecture })) as { sockel: string }).sockel
    expect(i('Intel Core i7 7700K', 'Kaby Lake')).toBe('LGA1151 (6. und 7. Generation)')
    expect(i('Intel Core i5 9400F', 'Coffee Lake Refresh')).toBe('LGA1151 (8. und 9. Generation)')
    expect(i('Intel Core i5 9400F', 'Unbekannt')).toBeNull()
  })

  test('alles vor DDR3 bleibt weg', () => {
    expect(eins('cpu', cpu('Intel Alt', { socket: 'LGA 775' }))).toBeUndefined()
  })
})

describe('Mainboard', () => {
  const board = (name: string, rest: Record<string, unknown> = {}) => roh(name, 'MSI', {
    socket: 'LGA 1151', chipset: 'Intel B360', form_factor: 'Micro ATX', memory: { max: 128, ram_type: 'DDR4', slots: 4 }, m2_slots: [{ size: '2280' }], ...rest,
  })

  test('Sockel und Format heißen wie im Katalog', () => {
    expect(daten('mainboard', board('MSI B360M'))).toMatchObject({ sockel: 'LGA1151 (8. und 9. Generation)', format: 'µATX', ramTyp: 'DDR4', ramPlaetze: 4, ramMaxGb: 128 })
    expect(daten('mainboard', board('MSI Z270', { chipset: 'Intel Z270' }))).toMatchObject({ sockel: 'LGA1151 (6. und 7. Generation)' })
    expect(daten('mainboard', board('MSI X', { form_factor: 'SSI EEB' }))).toMatchObject({ format: null })
  })

  test('M.2-Plätze und Bildausgänge sind dort unzuverlässig und bleiben leer, WLAN zählt nur, wenn es im Namen steht', () => {
    expect(daten('mainboard', board('MSI B360M'))).toMatchObject({ m2Plaetze: null, bildAusgaenge: null, wlan: null })
    expect(daten('mainboard', board('MSI B360M WIFI'))).toMatchObject({ wlan: true })
    expect(daten('mainboard', board('MSI B360M Wi-Fi'))).toMatchObject({ wlan: true })
  })

  test('SATA-Anschlüsse: 0 heißt dort nicht eingetragen', () => {
    expect(daten('mainboard', board('MSI B360M', { storage_devices: { sata_6_gb_s: 6 } }))).toMatchObject({ sataPlaetze: 6 })
    expect(daten('mainboard', board('MSI B360M', { storage_devices: { sata_6_gb_s: 0 } }))).toMatchObject({ sataPlaetze: null })
  })
})

describe('Grafikkarte', () => {
  const karte = (name: string, rest: Record<string, unknown> = {}, id?: string) => roh(name, 'MSI', {
    chipset: 'GeForce RTX 3060 12 GB', memory: 12, length: 235.4, tdp: 170, video_outputs: { hdmi_2_1: 1, displayport_1_4a: 3, dvi_d: 0 }, ...rest,
  }, id)

  test('Maße werden aufgerundet, damit nichts zu knapp gerechnet wird', () => {
    expect(daten('grafikkarte', karte('MSI A'))).toMatchObject({
      chip: 'rtx-3060', vramGb: 12, laengeMm: 236, verbrauchW: 170, netzteilMinW: null,
      anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 3 }],
    })
  })

  test('bei weniger als drei Ausgängen fehlt in der Datenbank oft DVI, dann gilt die Angabe nicht', () => {
    expect(daten('grafikkarte', karte('MSI A', { video_outputs: { hdmi_2_1: 1, displayport_1_4a: 1 } }))).toMatchObject({ anschluesse: null })
  })

  test('steht ein Ausgang unter zwei Versionen da, zählt er nur einmal', () => {
    expect(daten('grafikkarte', karte('MSI A', { video_outputs: { hdmi_2_1: 1, hdmi_2_0: 1, displayport_1_4a: 3 } }))).toMatchObject({ anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 3 }] })
  })

  test('wer beim Verbrauch weit von allen gleichen Chips abweicht, verliert die Angabe', () => {
    const teile = uebersetze('grafikkarte', [170, 170, 175, 750].map((tdp, i) => karte(`MSI ${i}`, { tdp }, `${i}0000000-0`)))
    expect(teile.map((t) => (t.daten as { verbrauchW: number }).verbrauchW)).toEqual([170, 170, 175, null])
  })
})

describe('Übrige Teile', () => {
  test('Kühler: gleiche Halterung heißt gleiche Sockel, bei Wasserkühlung sagt die Höhe nichts', () => {
    const k = (rest: Record<string, unknown>) => daten('kuehler', roh('A', 'X', { cpu_sockets: ['AM3', 'AM4', 'LGA 1151', 'LGA 775'], height: 159, water_cooled: false, ...rest }))
    expect(k({})).toEqual({ sockel: ['AM3', 'AM3+', 'AM4', 'LGA1151 (6. und 7. Generation)', 'LGA1151 (8. und 9. Generation)'], hoeheMm: 159, maxTdpW: null })
    expect(k({ water_cooled: true })).toMatchObject({ hoeheMm: null })
    expect(k({ height: 0, cpu_sockets: [] })).toEqual({ sockel: null, hoeheMm: null, maxTdpW: null })
  })

  test('RAM: nur Riegel für normale PCs', () => {
    const ram = (rest: Record<string, unknown>) => daten('ram', roh('A', 'X', { ram_type: 'DDR5', speed: 6000, form_factor: '288-pin DIMM', registered: 'Unbuffered', modules: { quantity: 2, capacity_gb: 16 }, capacity: 32, ...rest }))
    expect(ram({})).toEqual({ typ: 'DDR5', module: 2, gbProModul: 16, gbGesamt: 32, mts: 6000 })
    expect(ram({ form_factor: '262-pin SO-DIMM' })).toBeUndefined()
    expect(ram({ registered: 'Registered' })).toBeUndefined()
    expect(ram({ ram_type: 'DDR2' })).toBeUndefined()
  })

  test('SSD: Bauform und Anschluss, Festplatten bleiben weg', () => {
    const ssd = (storage_type: string, form_factor: string, iface: string, nvme: boolean) => daten('ssd', roh('A', 'X', { storage_type, form_factor, interface: iface, nvme, capacity: 1000 }))
    expect(ssd('SSD', 'M.2-2280', 'M.2 PCIe 4.0 x4', true)).toEqual({ anschluss: 'm2-pcie', gb: 1000, leseMbs: null })
    expect(ssd('SSD', 'M.2-2280', 'M.2 SATA', false)).toMatchObject({ anschluss: 'm2-sata' })
    expect(ssd('SSD', '2.5"', 'SATA 6.0 Gb/s', false)).toMatchObject({ anschluss: 'sata' })
    expect(ssd('SSD', '2.5"', 'U.2', false)).toBeUndefined()
    expect(ssd('HDD', '3.5"', 'SATA 6.0 Gb/s', false)).toBeUndefined()
  })

  test('Netzteil: unglaubwürdige Längen fallen weg', () => {
    const nt = (rest: Record<string, unknown>) => daten('netzteil', roh('A', 'X', { wattage: 750, form_factor: 'ATX', length: 140, efficiency_rating: '80+ Gold', ...rest }))
    expect(nt({})).toEqual({ watt: 750, format: 'ATX', laengeMm: 140, effizienz: '80 PLUS Gold' })
    expect(nt({ length: 86 })).toMatchObject({ laengeMm: null })
    expect(nt({ form_factor: 'SFX-L', length: 130, efficiency_rating: '80+' })).toMatchObject({ format: 'SFX', laengeMm: 130, effizienz: '80 PLUS' })
    expect(nt({ form_factor: 'TFX' })).toMatchObject({ format: null })
  })

  test('Gehäuse: das größte Format zählt, Maße werden abgerundet', () => {
    const g = (rest: Record<string, unknown>) => daten('gehaeuse', roh('A', 'X', { supported_motherboard_form_factors: ['Mini-ITX', 'ATX', 'Micro ATX'], supported_power_supply_form_factors: ['ATX'], max_video_card_length: 368.9, max_cpu_cooler_height: 170, volume: 39.2, ...rest }))
    expect(g({})).toEqual({ mainboardFormat: 'ATX', grafikkarteMaxMm: 368, kuehlerMaxMm: 170, netzteilFormat: 'ATX', netzteilMaxMm: null, volumenL: null, festplattenPlaetze: null })
    expect(g({ supported_power_supply_form_factors: ['SFX', 'SFX-L'], max_video_card_length: 9, max_cpu_cooler_height: 999 })).toMatchObject({ netzteilFormat: 'SFX', grafikkarteMaxMm: null, kuehlerMaxMm: null })
  })

  test('Monitor: Anschlüsse stehen als Text oder genauer als Liste da', () => {
    const m = (rest: Record<string, unknown>) => daten('monitor', roh('A', 'X', { screen_size: 27, refresh_rate: 164.8, panel_type: 'IPS', resolution: { horizontalRes: 2560, verticalRes: 1440 }, ...rest }))
    expect(m({ connectors: '2 x HDMI 2.11 x DisplayPort 1.4   1 x USB Type-C' })).toEqual({
      zoll: 27, aufloesung: 'wqhd', hz: 165, panel: 'IPS', anschluesse: [{ typ: 'hdmi', anzahl: 2 }, { typ: 'displayport', anzahl: 1 }], hoehenverstellbar: null,
    })
    const buchse = (connector: string, count: number, transport = 'native') => ({ connector, count, transport })
    expect(m({ connectors: '1 x VGA', display_inputs: [buchse('hdmi', 2), buchse('displayport', 1), buchse('usb_c', 1, 'dp_alt_mode'), buchse('usb_c', 1, 'usb')] })).toMatchObject({
      anschluesse: [{ typ: 'hdmi', anzahl: 2 }, { typ: 'displayport', anzahl: 1 }, { typ: 'usb-c', anzahl: 1 }],
    })
    expect(m({ resolution: { horizontalRes: 3440, verticalRes: 1440 } })).toMatchObject({ aufloesung: null, anschluesse: null })
  })

  test('Tastatur, Maus und Headset: Funk oder Kabel, notfalls laut Name', () => {
    expect(daten('tastatur', roh('A', 'X', { connectivity: ['Bluetooth', 'Wired USB-C'], layout: 'ANSI' }))).toEqual({ verbindung: 'funk', layout: null })
    expect(daten('maus', roh('A Wired Mouse', 'X', { connectivity: [], max_dpi: 8000 }))).toEqual({ verbindung: 'kabel', dpi: 8000 })
    expect(daten('maus', roh('A Mouse', 'X', { connectivity: [], max_dpi: 0 }))).toEqual({ verbindung: null, dpi: null })
    expect(daten('headset', roh('A Gaming Headset', 'X', { connection_types: ['Wired 3.5mm'] }))).toEqual({ anschluss: 'klinke', mikrofon: true })
    expect(daten('headset', roh('A Headphones', 'X', { connection_types: ['Bluetooth', 'USB-C'] }))).toEqual({ anschluss: 'funk', mikrofon: null })
  })

  test('Betriebssystem: Windows für Server bleibt draußen', () => {
    expect(uebersetze('betriebssystem', [roh('Microsoft Windows 11 Home', 'Microsoft'), roh('Windows Server 2019 Standard', 'Microsoft', {}, '87654321-0000-4000-8000-000000000000')]).map((t) => t.modell)).toEqual(['Windows 11 Home'])
  })

  test('Farbe nur, wenn sie eindeutig ist, RGB nur, wenn es dort steht', () => {
    expect(eins('maus', roh('A', 'X', { color: ['BLACK'], lighting: ['ARGB', 'Display'] }))).toMatchObject({ farbe: 'schwarz', rgb: true })
    expect(eins('maus', roh('A', 'X', { color: ['BLACK', 'WHITE'], lighting: ['None'] }))).toMatchObject({ farbe: null, rgb: null })
  })
})

describe('Neben dem PC', () => {
  test('Festplatte: nur 3,5 Zoll mit SATA, Drehzahl und Reihe stehen im Namen', () => {
    const hdd = (name: string, rest: Record<string, unknown> = {}) => daten('festplatte', roh(name, 'Western Digital', { storage_type: 'HDD', form_factor: '3.5"', interface: 'SATA 6.0 Gb/s', capacity: 8000, ...rest }))
    expect(hdd('Western Digital Red Plus 8TB HDD 3.5" 5640RPM SATA')).toEqual({ gb: 8000, upm: 5640, dauerbetrieb: true })
    expect(hdd('Western Digital Blue 8TB 3.5" HDD')).toEqual({ gb: 8000, upm: null, dauerbetrieb: null })
    expect(hdd('Klein', { form_factor: '2.5"' })).toBeUndefined()
    expect(hdd('Server', { interface: 'SAS 12.0 Gb/s' })).toBeUndefined()
    expect(hdd('SSD', { storage_type: 'SSD' })).toBeUndefined()
  })

  test('Tisch: Zoll im Namen werden Zentimeter und füllen fehlende Maße', () => {
    expect(eins('tisch', roh('IKEA TROTTEN Desk sit/stand 63x31 1/2 "', 'IKEA'))).toMatchObject({ modell: 'TROTTEN Desk sit/stand 160 × 80 cm', daten: { breiteCm: 160, tiefeCm: 80, stehhoehe: null, maxLastKg: null } })
    const tisch = (rest: Record<string, unknown>) => daten('tisch', roh('A', 'X', { overall_dimensions_mm: { width: 1050.92, depth: 498.475 }, height_adjustment_type: 'Fixed', max_supported_weight_kg: 50, ...rest }))
    expect(tisch({})).toEqual({ breiteCm: 105, tiefeCm: 50, stehhoehe: false, maxLastKg: 50 })
    expect(tisch({ height_adjustment_type: 'Electric' })).toMatchObject({ stehhoehe: true })
    // Von Hand verstellbar kann auch heißen: Beine, die man einmal einstellt.
    expect(tisch({ height_adjustment_type: 'Manual' })).toMatchObject({ stehhoehe: null })
    expect(tisch({ work_surface_dimensions_mm: { width: 2000, depth: 600 } })).toMatchObject({ breiteCm: null, tiefeCm: null })
    // Drei Maße sagen nicht, welches die Breite ist.
    expect(eins('tisch', roh('IKEA FREDDE Gaming desk 55 1/8/72 7/8x29 1/8x57 1/2 "', 'IKEA'))).toMatchObject({ modell: 'FREDDE Gaming desk 55 1/8/72 7/8x29 1/8x57 1/2 "', daten: { breiteCm: null } })
  })

  test('Stuhl: Traglast ist dort unzuverlässig, abgeschnittene Zollmaße fallen aus dem Namen', () => {
    expect(eins('stuhl', roh('IKEA MILLBERGET Swivel chair 27 1/2 \\ Murum Black', 'IKEA'))).toMatchObject({ modell: 'MILLBERGET Swivel chair Murum Black', daten: { maxLastKg: null, lordose: null, armlehnen: null } })
    expect(daten('stuhl', roh('A', 'X', { max_user_weight_kg: 129, armrest_adjustability: 'MultiDirectional', lumbar_support: 'Fixed' }))).toEqual({ maxLastKg: null, lordose: true, armlehnen: 'verstellbar' })
    expect(daten('stuhl', roh('A', 'X', { armrest_adjustability: 'NoArmrests' }))).toMatchObject({ armlehnen: null })
    expect(eins('stuhl', roh('IKEA LAGKAPTEN / 2 ALEX, 78 3/4x23 5/8 " Black-brown/black', 'IKEA'))).toBeUndefined()
  })

  test('Webcam: höchste Auflösung aus Angabe und Name, Mikrofon nur, wenn es dort steht', () => {
    const cam = (name: string, resolution?: string) => daten('webcam', roh(name, 'Logitech', { resolution }))
    expect(cam('Logitech MX BRIO 4K 1080p Webcam')).toEqual({ aufloesung: 'uhd', mikrofon: null })
    expect(cam('Logitech C270 720p Webcam')).toMatchObject({ aufloesung: 'hd' })
    expect(cam('Logitech Brio 500 Webcam, Dual Noise Reduction Mics', '1080p')).toEqual({ aufloesung: 'fhd', mikrofon: true })
    expect(cam('Logitech C920e HD 1080p Mic-Disabled Webcam')).toMatchObject({ mikrofon: null })
    expect(cam('Eine Webcam', '2k')).toEqual({ aufloesung: null, mikrofon: null })
  })

  test('Mikrofon: wer USB hat, braucht kein Zusatzgerät', () => {
    const mikro = (...connectivity_type: string[]) => daten('mikrofon', roh('A', 'X', { connectivity_type }))
    expect([mikro('XLR'), mikro('USB-C', 'XLR'), mikro('USB-A'), mikro('3.5mm Jack'), mikro()]).toEqual([{ anschluss: 'xlr' }, { anschluss: 'usb' }, { anschluss: 'usb' }, { anschluss: null }, { anschluss: null }])
  })

  test('Laptop: Bildschirmgröße und macOS aus dem Namen, Chromebooks bleiben weg', () => {
    expect(daten('laptop', roh('HP 15.6-inch Full HD Laptop', 'HP'))).toMatchObject({ zoll: 15.6, system: null, ramGb: null })
    expect(daten('laptop', roh('HP 15.6 in Laptop 15-fd0113dx', 'HP'))).toMatchObject({ zoll: 15.6 })
    expect(daten('laptop', roh('Apple MacBook Air 13-inch, Midnight', 'Apple'))).toMatchObject({ zoll: 13, system: 'macos' })
    expect(daten('laptop', roh('Dell 14 Plus Laptop', 'Dell'))).toMatchObject({ zoll: null })
    expect(eins('laptop', roh('HP 14-inch Chromebook 14a', 'HP'))).toBeUndefined()
  })

  test('Lautsprecher und Mauspads kommen nur mit Namen', () => {
    expect(daten('lautsprecher', roh('Logitech S150 2.0 Channel 2.4 W', 'Logitech'))).toEqual({ anschluesse: null, watt: null })
    expect(daten('zubehoer', roh('SteelSeries QcK Heavy', 'SteelSeries'))).toEqual({ art: 'mauspad', maxZoll: null })
  })
})

describe('Archiv lesen', () => {
  function kopf(name: string, groesse: number, typ = '0') {
    const b = Buffer.alloc(512)
    b.write(name, 0)
    b.write(groesse.toString(8).padStart(11, '0'), 124)
    b.write(typ, 156)
    return b
  }
  const inhalt = (text: string) => Buffer.concat([Buffer.from(text), Buffer.alloc((512 - (Buffer.byteLength(text) % 512)) % 512)])

  test('liefert Dateien mit Namen und Inhalt, auch bei sehr langen Namen', () => {
    const lang = `ordner/${'x'.repeat(120)}.json`
    const satz = ` path=${lang}\n`
    const pax = `${satz.length + 3}${satz}`
    const tar = gzipSync(Buffer.concat([
      kopf('ordner/', 0, '5'), kopf('ordner/a.json', 7), inhalt('{"a":1}'),
      kopf('pax', pax.length, 'x'), inhalt(pax), kopf('abgeschnitten', 2), inhalt('{}'), Buffer.alloc(1024),
    ]))
    expect([...leseTar(tar)].map((d) => [d.name, d.inhalt.toString()])).toEqual([['ordner/a.json', '{"a":1}'], [lang, '{}']])
  })
})
