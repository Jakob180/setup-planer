import type { BildAnschluesse, BildTyp, DatenVon, Kategorie, MainboardFormat, RamTyp } from '../../src/logik/modell'

/**
 * Übersetzt Einträge aus BuildCores OpenDB in unser Produktmodell.
 * Übernommen wird nur, was im Vergleich mit unseren belegten Produkten gestimmt hat. Alles andere bleibt `null`,
 * also "nicht prüfbar". Welche Felder das sind und warum, steht in docs/daten-pflegen.md.
 * Die Datei läuft direkt in Node, deshalb hier nur Typen importieren.
 */

/** Für NAS, Licht, Netzwerk, Taschen und Kabel hat die Datenbank nichts Brauchbares. */
export type OpendbKategorie = Exclude<Kategorie, 'nas' | 'licht' | 'netzwerk' | 'tasche' | 'kabel'>

export type Rohteil = { opendb_id: string; metadata: { name?: string | null; manufacturer?: string | null } } & Record<string, unknown>
export type Teil = { id: string; hersteller: string; modell: string; farbe: string | null; rgb: true | null; daten: DatenVon<OpendbKategorie> }

/** Wie die Dateien dort heißen */
export const ORDNER: Record<OpendbKategorie, string> = {
  cpu: 'CPU', kuehler: 'CPUCooler', mainboard: 'Motherboard', ram: 'RAM', grafikkarte: 'GPU', ssd: 'Storage', netzteil: 'PSU',
  gehaeuse: 'PCCase', monitor: 'Monitor', tastatur: 'Keyboard', maus: 'Mouse', headset: 'Headphones', betriebssystem: 'OS',
  laptop: 'Laptop', festplatte: 'Storage', lautsprecher: 'Speaker', mikrofon: 'Microphone', webcam: 'Webcam', tisch: 'Desk', stuhl: 'Chair', zubehoer: 'Mousepad',
}

/* ---------- Kleine Helfer. 0, "None" und Fehlendes heißen in der Datenbank alle "unbekannt". ---------- */

const tief = (r: Rohteil, pfad: string) => pfad.split('.').reduce<unknown>((x, k) => (x as Record<string, unknown> | null | undefined)?.[k], r)
const text = (r: Rohteil, pfad: string) => {
  const x = tief(r, pfad)
  return typeof x === 'string' && x !== 'None' ? x : ''
}
const liste = (r: Rohteil, pfad: string) => {
  const x = tief(r, pfad)
  return Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : []
}
function zahl(r: Rohteil, pfad: string, { min = 1, max = 100_000, runde = Math.round }: { min?: number; max?: number; runde?: (x: number) => number } = {}): number | null {
  const x = tief(r, pfad)
  return typeof x === 'number' && x >= min && x <= max ? runde(x) : null
}
const RAM = new Set(['DDR3', 'DDR4', 'DDR5'])

/* ---------- Sockel ---------- */

const LGA1151_ALT = 'LGA1151 (6. und 7. Generation)'
const LGA1151_NEU = 'LGA1151 (8. und 9. Generation)'
/** Sockel mit DDR3 oder neuer, die in normalen PCs stecken. Notebooks, Server und Älteres bleiben weg. */
const SOCKEL = new Set([
  'AM1', 'AM3', 'AM3+', 'AM4', 'AM5', 'FM1', 'FM2', 'FM2+', 'TR4', 'sTRX4', 'sTR5', 'LGA1150', 'LGA1151', 'LGA1155', 'LGA1156',
  'LGA1200', 'LGA1366', 'LGA1700', 'LGA1851', 'LGA2011', 'LGA2011-3', 'LGA2066', LGA1151_ALT, LGA1151_NEU,
])
const sockelName = (roh: string) => ({ sTR4: 'TR4', 'LGA1151v2': LGA1151_NEU } as Record<string, string>)[roh.replace('LGA ', 'LGA')] ?? roh.replace('LGA ', 'LGA')

function lga1151(neu: boolean, alt: boolean) {
  return neu === alt ? null : neu ? LGA1151_NEU : LGA1151_ALT
}

/** Diese Sockel haben dieselbe Halterung. Ein Kühler, der auf den ersten passt, passt auch auf die anderen. */
const GLEICHE_HALTERUNG: Record<string, string[]> = { AM3: ['AM3+'], FM2: ['FM2+'], LGA1151: [LGA1151_ALT, LGA1151_NEU] }

/* ---------- Bildanschlüsse ---------- */

const BILD: [RegExp, BildTyp][] = [[/^hdmi/i, 'hdmi'], [/^display\s*port/i, 'displayport'], [/^dvi/i, 'dvi'], [/^vga/i, 'vga'], [/^usb_c$/, 'usb-c']]

/** Dieselbe Buchse steht manchmal unter zwei Versionen da (HDMI 2.0 und 2.1). Deshalb zählt je Art der größte Wert. */
function anschluesse(paare: [name: string, anzahl: number][]): BildAnschluesse | null {
  const jeTyp = new Map<BildTyp, number>()
  for (const [name, anzahl] of paare) {
    const typ = BILD.find(([muster]) => muster.test(name))?.[1]
    if (typ && anzahl > 0) jeTyp.set(typ, Math.max(jeTyp.get(typ) ?? 0, anzahl))
  }
  return jeTyp.size === 0 ? null : [...jeTyp].map(([typ, anzahl]) => ({ typ, anzahl }))
}

/** USB-C zählt nur, wenn dabeisteht, dass darüber ein Bild kommt. */
function monitorAnschluesse(r: Rohteil): BildAnschluesse | null {
  type Buchse = { connector?: string; count?: number; transport?: string }
  if (Array.isArray(r.display_inputs) && r.display_inputs.length > 0) {
    return anschluesse((r.display_inputs as Buchse[]).filter((b) => b.connector !== 'usb_c' || b.transport === 'dp_alt_mode').map((b) => [b.connector ?? '', b.count ?? 0]))
  }
  return anschluesse([...text(r, 'connectors').matchAll(/(\d)\s*x\s*(HDMI|DisplayPort|DVI|VGA)/gi)].map((m) => [m[2]!, Number(m[1])]))
}

/* ---------- Je Kategorie. `null` als Ergebnis heißt: Dieses Teil gehört nicht in unsere Suche. ---------- */

/** Prozessoren und Karten mit Messwerten, siehe daten/fps. Ein Test vergleicht beide Listen. */
export const CPU_CHIPS: Record<string, string> = {
  'AMD Ryzen 5 5600': 'ryzen-5-5600', 'AMD Ryzen 5 7600X': 'ryzen-5-7600x', 'AMD Ryzen 5 9600X': 'ryzen-5-9600x',
  'AMD Ryzen 7 5800X3D 3.4 GHz 8-Core AM4': 'ryzen-7-5800x3d', 'AMD Ryzen 7 5800X3D 10th Anniversary Edition': 'ryzen-7-5800x3d', 'AMD Ryzen 7 7700X': 'ryzen-7-7700x',
  'AMD Ryzen 7 9700X': 'ryzen-7-9700x', 'AMD Ryzen 7 7800X3D': 'ryzen-7-7800x3d', 'AMD Ryzen 7 9800X3D': 'ryzen-7-9800x3d',
  'AMD Ryzen 9 7950X': 'ryzen-9-7950x', 'AMD Ryzen 9 7950X3D': 'ryzen-9-7950x3d', 'AMD Ryzen 9 9950X': 'ryzen-9-9950x',
  // Das F steht nur für die fehlende Grafikeinheit.
  'Intel Core i9 12900K': 'core-i9-12900k', 'Intel Core i9 12900KF': 'core-i9-12900k', 'Intel Core i9-14900K': 'core-i9-14900k', 'Intel Core i9-14900KF': 'core-i9-14900k',
  'Intel Core Ultra 9 285K': 'core-ultra-9-285k',
}
/** Diese Karten gibt es mit verschieden viel Speicher und deutlich anderem Tempo. Hier gehört die Größe zum Namen. */
const NACH_SPEICHER = ['GeForce RTX 3080', 'GeForce RTX 4060 Ti', 'GeForce RTX 5060 Ti', 'Radeon RX 9060 XT']
export const KARTEN_CHIPS: Record<string, string> = {
  'GeForce RTX 3050 6 GB': 'rtx-3050-6gb', 'GeForce RTX 3050 8 GB': 'rtx-3050-8gb', 'GeForce RTX 3060 12 GB': 'rtx-3060', 'GeForce RTX 3060 Ti': 'rtx-3060-ti',
  // LHR bremst nur das Schürfen von Kryptowährung, nicht Spiele.
  'GeForce RTX 3070': 'rtx-3070', 'GeForce RTX 3070 LHR': 'rtx-3070', 'GeForce RTX 3070 Ti': 'rtx-3070-ti', 'GeForce RTX 3080 10 GB': 'rtx-3080', 'GeForce RTX 3080 Ti': 'rtx-3080-ti',
  'GeForce RTX 3090': 'rtx-3090', 'GeForce RTX 3090 Ti': 'rtx-3090-ti',
  'GeForce RTX 4060': 'rtx-4060', 'GeForce RTX 4060 Ti 8 GB': 'rtx-4060-ti-8gb', 'GeForce RTX 4060 Ti 16 GB': 'rtx-4060-ti-16gb', 'GeForce RTX 4070': 'rtx-4070',
  'GeForce RTX 4070 SUPER': 'rtx-4070-super', 'GeForce RTX 4070 Ti': 'rtx-4070-ti', 'GeForce RTX 4070 Ti SUPER': 'rtx-4070-ti-super', 'GeForce RTX 4080': 'rtx-4080',
  'GeForce RTX 4080 SUPER': 'rtx-4080-super', 'GeForce RTX 4090': 'rtx-4090',
  'GeForce RTX 5050': 'rtx-5050', 'GeForce RTX 5060': 'rtx-5060', 'GeForce RTX 5060 Ti 8 GB': 'rtx-5060-ti-8gb', 'GeForce RTX 5060 Ti 16 GB': 'rtx-5060-ti-16gb',
  'GeForce RTX 5070': 'rtx-5070', 'GeForce RTX 5070 Ti': 'rtx-5070-ti', 'GeForce RTX 5080': 'rtx-5080', 'GeForce RTX 5090': 'rtx-5090',
  'Radeon RX 6600': 'rx-6600', 'Radeon RX 6600 XT': 'rx-6600-xt', 'Radeon RX 6650 XT': 'rx-6650-xt', 'Radeon RX 6700 XT': 'rx-6700-xt', 'Radeon RX 6750 XT': 'rx-6750-xt',
  'Radeon RX 6800 XT': 'rx-6800-xt', 'Radeon RX 6900 XT': 'rx-6900-xt', 'Radeon RX 6950 XT': 'rx-6950-xt', 'Radeon RX 7600': 'rx-7600', 'Radeon RX 7700 XT': 'rx-7700-xt',
  'Radeon RX 7800 XT': 'rx-7800-xt', 'Radeon RX 7900 XT': 'rx-7900-xt', 'Radeon RX 7900 XTX': 'rx-7900-xtx', 'Radeon RX 9060 XT 8 GB': 'rx-9060-xt-8gb',
  'Radeon RX 9060 XT 16 GB': 'rx-9060-xt-16gb', 'Radeon RX 9070': 'rx-9070', 'Radeon RX 9070 GRE': 'rx-9070-gre', 'Radeon RX 9070 XT': 'rx-9070-xt',
  'Arc B570': 'arc-b570', 'Arc B580': 'arc-b580',
}

/** "GeForce RTX 5060 Ti" ohne Größe und ohne Speicherangabe bleibt unbekannt: Das kann die langsamere sein. */
function kartenChip(chipsatz: string, vramGb: number | null): string | null {
  return KARTEN_CHIPS[NACH_SPEICHER.includes(chipsatz) ? `${chipsatz} ${vramGb} GB` : chipsatz] ?? null
}

const FORMATE: Record<string, MainboardFormat> = { 'Mini-ITX': 'ITX', 'Thin Mini-ITX': 'ITX', 'Micro ATX': 'µATX', ATX: 'ATX', EATX: 'E-ATX' }
const GROESSE: MainboardFormat[] = ['ITX', 'µATX', 'ATX', 'E-ATX']
const AUFLOESUNG: Record<string, 'fhd' | 'wqhd' | 'uhd'> = { '1920x1080': 'fhd', '2560x1440': 'wqhd', '3840x2160': 'uhd' }
const TRAY = /\s*\bOEM\/Tray\b/i

const nameVon = (r: Rohteil) => (r.metadata.name ?? '').replace(/\s+/g, ' ').trim()

function verbindung(r: Rohteil): 'funk' | 'kabel' | null {
  const alles = [...liste(r, 'connectivity'), nameVon(r)].join(' ')
  return /wireless|bluetooth|kabellos/i.test(alles) ? 'funk' : /wired/i.test(alles) ? 'kabel' : null
}

/** Fehlt die Angabe, kann das "keine" oder "nicht eingetragen" heißen. Bei diesen Namen ist es sicher "keine". */
const ohneGrafik = (name: string, sockel: string) => /^Intel.*\dK?F\b/.test(name) || (sockel === 'AM4' && /Ryzen .*\d(X|XT|X3D)?$/.test(name.replace(TRAY, '')))

/** Tische tragen ihr Maß in Zoll im Namen: 63x31 1/2 " */
const ZOLLMASS = /(?<=\s)(\d+)(?: (\d)\/(\d))?x(\d+)(?: (\d)\/(\d))? ?"/
function zollmass(name: string): { breite: number; tiefe: number } | null {
  const m = ZOLLMASS.exec(name)
  const cm = (ab: number) => Math.round((Number(m![ab]) + (m![ab + 1] ? Number(m![ab + 1]) / Number(m![ab + 2]) : 0)) * 2.54)
  return m && { breite: cm(1), tiefe: cm(4) }
}

/** Platte und Gesamtmaß widersprechen sich manchmal um ganze Größen. Dann gilt keines von beiden. */
function tischmass(r: Rohteil, seite: 'width' | 'depth', ausNamen: number | undefined): number | null {
  const cm = (mm: number) => Math.round(mm / 10)
  const werte = ['work_surface_dimensions_mm', 'overall_dimensions_mm'].flatMap((f) => zahl(r, `${f}.${seite}`, { min: 300, max: 4000, runde: cm }) ?? [])
  const alle = ausNamen === undefined ? werte : [ausNamen, ...werte]
  return alle.length > 0 && Math.max(...alle) - Math.min(...alle) <= 5 ? alle[0]! : null
}

const DATEN: { [K in OpendbKategorie]: (r: Rohteil) => DatenVon<K> | null } = {
  cpu(r) {
    const sockel = sockelName(text(r, 'socket'))
    if (!SOCKEL.has(sockel)) return null
    const familie = text(r, 'microarchitecture')
    const ramTypen = liste(r, 'specifications.memory.types').filter((t): t is RamTyp => RAM.has(t)).toSorted()
    return {
      chip: CPU_CHIPS[nameVon(r).replace(TRAY, '')] ?? null,
      sockel: sockel === 'LGA1151' ? lga1151(familie.startsWith('Coffee Lake'), /^(Skylake|Kaby Lake)/.test(familie)) : sockel,
      ramTypen: ramTypen.length > 0 ? ramTypen : null,
      tdpW: zahl(r, 'specifications.tdp'),
      maxW: zahl(r, 'specifications.ppt'),
      kerne: zahl(r, 'cores.total'),
      grafik: text(r, 'specifications.integratedGraphics.model') ? true : ohneGrafik(nameVon(r), sockel) ? false : null,
      kuehlerDabei: TRAY.test(nameVon(r)) ? false : null,
    }
  },
  kuehler(r) {
    const sockel = [...new Set(liste(r, 'cpu_sockets').map(sockelName).filter((s) => SOCKEL.has(s)).flatMap((s) => (s === 'LGA1151' ? [] : [s]).concat(GLEICHE_HALTERUNG[s] ?? [])))].toSorted()
    return { sockel: sockel.length > 0 ? sockel : null, hoeheMm: r.water_cooled === true ? null : zahl(r, 'height', { min: 15, max: 200, runde: Math.ceil }), maxTdpW: null }
  },
  mainboard(r) {
    const sockel = sockelName(text(r, 'socket'))
    const ramTyp = text(r, 'memory.ram_type') as RamTyp
    if (!SOCKEL.has(sockel) || !RAM.has(ramTyp)) return null
    const chipsatz = text(r, 'chipset')
    return {
      sockel: sockel === 'LGA1151' ? lga1151(/(3[1679]0|36[05]|C24[26])$/.test(chipsatz), /([12][1579]0|C23[26])$/.test(chipsatz)) : sockel,
      ramTyp,
      ramPlaetze: zahl(r, 'memory.slots', { max: 16 }),
      ramMaxGb: zahl(r, 'memory.max'),
      format: FORMATE[text(r, 'form_factor')] ?? null,
      m2Plaetze: null,
      sataPlaetze: zahl(r, 'storage_devices.sata_6_gb_s', { max: 24 }),
      wlan: /wi-?fi/i.test(nameVon(r)) ? true : null,
      bildAusgaenge: null,
    }
  },
  ram(r) {
    const typ = text(r, 'ram_type') as RamTyp
    if (!RAM.has(typ) || /SO-DIMM/.test(text(r, 'form_factor')) || text(r, 'registered') === 'Registered') return null
    const [module, gbProModul, gbGesamt] = [zahl(r, 'modules.quantity', { max: 16 }), zahl(r, 'modules.capacity_gb'), zahl(r, 'capacity')]
    const stimmt = module !== null && gbProModul !== null && module * gbProModul === gbGesamt
    return { typ, module: stimmt ? module : null, gbProModul: stimmt ? gbProModul : null, gbGesamt, mts: zahl(r, 'speed') }
  },
  grafikkarte(r) {
    // Bei Karten sagt die Datenbank zu USB-C nichts Genaueres, deshalb bleibt es weg.
    const bild = anschluesse(Object.entries(r.video_outputs ?? {}).filter(([name]) => name !== 'usb_c').map(([name, anzahl]) => [name, Number(anzahl)]))
    return {
      chip: kartenChip(text(r, 'chipset'), zahl(r, 'memory')),
      vramGb: zahl(r, 'memory'),
      laengeMm: zahl(r, 'length', { min: 60, max: 450, runde: Math.ceil }),
      verbrauchW: zahl(r, 'tdp'),
      netzteilMinW: null,
      anschluesse: bild && bild.reduce((s, a) => s + a.anzahl, 0) >= 3 ? bild : null,
    }
  },
  ssd(r) {
    if (text(r, 'storage_type') !== 'SSD') return null
    const [form, iface] = [text(r, 'form_factor'), text(r, 'interface')]
    const anschluss = form.startsWith('M.2') ? (r.nvme === true ? 'm2-pcie' : 'm2-sata') : form === '2.5"' && iface.startsWith('SATA') ? 'sata' : null
    return anschluss && { anschluss, gb: zahl(r, 'capacity'), leseMbs: null }
  },
  netzteil(r) {
    const form = text(r, 'form_factor')
    const format = form === 'ATX' ? 'ATX' : form === 'SFX' || form === 'SFX-L' ? 'SFX' : null
    const effizienz = text(r, 'efficiency_rating')
    return {
      watt: zahl(r, 'wattage'),
      format,
      laengeMm: zahl(r, 'length', { min: format === 'ATX' ? 120 : 95, max: 250, runde: Math.ceil }),
      effizienz: effizienz ? effizienz.replace('80+', '80 PLUS') : null,
    }
  },
  gehaeuse(r) {
    const formate = liste(r, 'supported_motherboard_form_factors').flatMap((f) => FORMATE[f] ?? [])
    const netzteile = liste(r, 'supported_power_supply_form_factors')
    return {
      mainboardFormat: GROESSE.findLast((g) => formate.includes(g)) ?? null,
      grafikkarteMaxMm: zahl(r, 'max_video_card_length', { min: 100, max: 700, runde: Math.floor }),
      kuehlerMaxMm: zahl(r, 'max_cpu_cooler_height', { min: 25, max: 260, runde: Math.floor }),
      netzteilFormat: netzteile.includes('ATX') ? 'ATX' : netzteile.some((n) => n.startsWith('SFX')) ? 'SFX' : null,
      netzteilMaxMm: null,
      volumenL: null,
      festplattenPlaetze: null,
    }
  },
  monitor(r) {
    return {
      zoll: zahl(r, 'screen_size', { min: 7, max: 100, runde: (x) => Math.round(x * 10) / 10 }),
      aufloesung: AUFLOESUNG[`${tief(r, 'resolution.horizontalRes')}x${tief(r, 'resolution.verticalRes')}`] ?? null,
      hz: zahl(r, 'refresh_rate', { min: 24, max: 2000 }),
      panel: text(r, 'panel_type') || null,
      anschluesse: monitorAnschluesse(r),
      hoehenverstellbar: null,
    }
  },
  tastatur: (r) => ({ verbindung: verbindung(r), layout: null }),
  maus: (r) => ({ verbindung: verbindung(r), dpi: zahl(r, 'max_dpi') }),
  headset(r) {
    const wege = [...liste(r, 'connection_types'), nameVon(r)].join(' ')
    return {
      anschluss: /wireless|bluetooth/i.test(wege) ? 'funk' : /3\.5\s*mm/i.test(wege) ? 'klinke' : /usb/i.test(wege) ? 'usb' : null,
      mikrofon: r.has_microphone === true || /headset/i.test(nameVon(r)) ? true : null,
    }
  },
  betriebssystem: (r) => (/\bserver\b/i.test(nameVon(r)) ? null : { sprache: null }),
  laptop(r) {
    const name = nameVon(r)
    // Auf einem Chromebook laufen die Programme nicht, für die wir planen.
    if (/chromebook/i.test(name)) return null
    const zoll = Number(/\b(1\d(?:\.\d)?)(?:[- ]inch|["”]| in )/i.exec(name)?.[1])
    return {
      zoll: zoll || null, pixel: null, prozessor: null, kerne: null, ramGb: null, ssdGb: null, grafik: null, vramGb: null, gewichtG: null, akkuWh: null,
      system: /^Apple\b/.test(name) ? 'macos' : null, bildAusgaenge: null,
    }
  },
  festplatte(r) {
    if (text(r, 'storage_type') !== 'HDD' || text(r, 'form_factor') !== '3.5"' || !text(r, 'interface').startsWith('SATA')) return null
    const name = nameVon(r)
    return { gb: zahl(r, 'capacity'), upm: Number(/(\d{4,5}) ?RPM/i.exec(name)?.[1]) || null, dauerbetrieb: /\bNAS\b|IronWolf|\bRed (Plus|Pro)\b/i.test(name) ? true : null }
  },
  // Die Watt in den Namen sind mal Dauer-, mal Spitzenleistung und passen nicht zu den Herstellerangaben.
  lautsprecher: () => ({ anschluesse: null, watt: null }),
  mikrofon(r) {
    const wege = liste(r, 'connectivity_type')
    return { anschluss: wege.some((w) => w.startsWith('USB')) ? 'usb' : wege.includes('XLR') ? 'xlr' : null }
  },
  webcam(r) {
    const name = nameVon(r)
    const alles = `${text(r, 'resolution')} ${name}`
    return {
      aufloesung: /\b4k\b/i.test(alles) ? 'uhd' : /\b1080p\b/i.test(alles) ? 'fhd' : /\b720p\b/i.test(alles) ? 'hd' : null,
      mikrofon: /\bmic(s|rophones?)?\b/i.test(name) && !/mic-disabled|(no|without) mic/i.test(name) ? true : null,
    }
  },
  tisch(r) {
    const imNamen = zollmass(nameVon(r))
    const verstellung = text(r, 'height_adjustment_type')
    return {
      breiteCm: tischmass(r, 'width', imNamen?.breite),
      tiefeCm: tischmass(r, 'depth', imNamen?.tiefe),
      stehhoehe: verstellung === 'Electric' ? true : verstellung === 'Fixed' ? false : null,
      maxLastKg: zahl(r, 'max_supported_weight_kg', { min: 10, max: 400, runde: Math.floor }),
    }
  },
  // Bei der Traglast steht zum Beispiel für alle Größen eines Stuhls derselbe Wert. Darauf soll sich niemand verlassen.
  stuhl: (r) => /LAGKAPTEN|\bdesk\b/i.test(nameVon(r)) ? null : ({
    maxLastKg: null,
    lordose: /^(Adjustable|Fixed)$/.test(text(r, 'lumbar_support')) ? true : null,
    armlehnen: /^(MultiDirectional|HeightAdjustable)$/.test(text(r, 'armrest_adjustability')) ? 'verstellbar' : null,
  }),
  zubehoer: () => ({ art: 'mauspad', maxZoll: null }),
}

/* ---------- Name, Farbe, Licht ---------- */

const FARBEN: Record<string, string> = {
  BLACK: 'schwarz', WHITE: 'weiß', GREY: 'grau', RED: 'rot', BLUE: 'blau', GREEN: 'grün', GOLD: 'gold', BROWN: 'braun',
  ORANGE: 'orange', YELLOW: 'gelb', PINK: 'rosa', PURPLE: 'lila',
}
const BUCHSEN = /[\s,]*(\b(and|with|w\/)\s+)?(\d\s*x\s*)?USB \d.*$/i
const ZUSATZ = / (Technology|Bare Drives)$/

/** Was am Namen je Kategorie stört. Überall sonst fällt nur "OEM" bei Tray-Ware weg. */
const NAMEN: Partial<Record<OpendbKategorie, (name: string) => string>> = {
  gehaeuse: (name) => name.replace(BUCHSEN, ''),
  tisch: (name) => name.replace(ZOLLMASS, () => `${zollmass(name)!.breite} × ${zollmass(name)!.tiefe} cm`),
  // Dort fehlt nach dem Zollzeichen der Rest: "Office chair 23 5/8 \"
  stuhl: (name) => name.replace(/ \d+( \d\/\d)? \\/, ''),
}

const dicht = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Der Name ohne den Hersteller davor, auch wenn er dort etwas anders geschrieben ist ("In Win", "InWin"). Sonst `null`. */
function ohneHersteller(name: string, hersteller: string): string | null {
  const ziel = dicht(hersteller)
  const woerter = name.split(' ')
  for (let i = 1; ziel && i < woerter.length; i++) if (dicht(woerter.slice(0, i).join('')) === ziel) return woerter.slice(i).join(' ').replace(/^[^\p{L}\p{N}(]+\s/u, '')
  return null
}

/** Diese Namen stehen oft vorn, weil der Chip von dort kommt, nicht das Teil. */
const CHIPHERSTELLER = new Set(['amd', 'nvidia', 'intel'])

/** Trennt Hersteller und Modell. Beginnt der Name mit einem anderen Hersteller als dem eingetragenen, stimmt der Name. */
function benenne(name: string, eingetragen: string, bekannte: string[]): [hersteller: string, modell: string] {
  const direkt = ohneHersteller(name, eingetragen)
  if (direkt) return [eingetragen, direkt]
  for (const marke of bekannte) {
    const rest = eingetragen && CHIPHERSTELLER.has(marke.toLowerCase()) ? null : ohneHersteller(name, marke)
    if (rest) return [marke, rest]
  }
  return [eingetragen, name]
}

function kuerze(name: string): string {
  return name.length <= 90 ? name : `${name.slice(0, 90).replace(/\s+\S*$/, '')} …`
}

function haeufigste(werte: string[]): Map<string, string> {
  const anzahl = new Map<string, number>()
  for (const w of werte) anzahl.set(w, (anzahl.get(w) ?? 0) + 1)
  const beste = new Map<string, string>()
  for (const [w, n] of anzahl) {
    const bisher = beste.get(w.toLowerCase())
    if (bisher === undefined || n > anzahl.get(bisher)!) beste.set(w.toLowerCase(), w)
  }
  return beste
}

/* ---------- Alles zusammen ---------- */

/** Weicht der Verbrauch um mehr als 35 % vom mittleren Wert desselben Chips ab, steht dort meist die Netzteil-Empfehlung. */
function ohneAusreisser(teile: { roh: Rohteil; teil: Teil }[]) {
  const jeChip = new Map<string, number[]>()
  const verbrauch = ({ teil }: { teil: Teil }) => (teil.daten as DatenVon<'grafikkarte'>).verbrauchW
  for (const t of teile) {
    const w = verbrauch(t)
    if (w !== null) jeChip.set(text(t.roh, 'chipset'), [...(jeChip.get(text(t.roh, 'chipset')) ?? []), w])
  }
  for (const t of teile) {
    const w = verbrauch(t)
    const alle = jeChip.get(text(t.roh, 'chipset'))?.toSorted((a, b) => a - b) ?? []
    const mitte = alle[Math.floor((alle.length - 1) / 2)]
    if (w !== null && mitte !== undefined && alle.length >= 3 && Math.abs(w / mitte - 1) > 0.35) (t.teil.daten as DatenVon<'grafikkarte'>).verbrauchW = null
  }
}

/** Gleicher Name heißt gleiches Teil. Lücken füllen sich gegenseitig, bei Widersprüchen bleibt das Feld leer. */
function verschmelze(teile: Teil[]): Teil[] {
  const jeName = new Map<string, Teil[]>()
  for (const t of teile) {
    const name = `${t.hersteller} ${t.modell}`.toLowerCase()
    jeName.set(name, [...(jeName.get(name) ?? []), t])
  }
  const einig = (werte: unknown[]) => {
    const bekannt = werte.filter((w) => w !== null)
    return bekannt.every((w) => JSON.stringify(w) === JSON.stringify(bekannt[0])) ? (bekannt[0] ?? null) : null
  }
  return [...jeName.values()].map((gruppe) => {
    const [erstes] = gruppe.toSorted((a, b) => (a.id < b.id ? -1 : 1)) as [Teil, ...Teil[]]
    const daten = Object.fromEntries(Object.keys(erstes.daten).map((feld) => [feld, einig(gruppe.map((t) => (t.daten as Record<string, unknown>)[feld]))]))
    return { ...erstes, farbe: einig(gruppe.map((t) => t.farbe)) as string | null, rgb: einig(gruppe.map((t) => t.rgb)) as true | null, daten: daten as Teil['daten'] }
  })
}

export function uebersetze(kategorie: OpendbKategorie, roh: Rohteil[]): Teil[] {
  const hersteller = (r: Rohteil) => (r.metadata.manufacturer ?? '').replace(/\s+/g, ' ').trim().replace(ZUSATZ, '')
  const schreibweise = haeufigste(roh.map(hersteller))
  // Lange zuerst, damit "Cooler Master" vor "Cooler" gilt.
  const bekannte = [...schreibweise.values()].filter(Boolean).toSorted((a, b) => b.length - a.length)
  const teile = roh.flatMap((r) => {
    const name = NAMEN[kategorie]?.(nameVon(r)) ?? nameVon(r).replace(TRAY, ' Tray')
    const daten = name && DATEN[kategorie](r)
    if (!daten) return []
    const [marke, modell] = benenne(name, schreibweise.get(hersteller(r).toLowerCase()) ?? '', bekannte)
    const [farbe, ...weitere] = liste(r, 'color').filter((f) => f !== 'RGB')
    const teil: Teil = {
      id: `opendb-${r.opendb_id.slice(0, 8).toLowerCase()}`,
      hersteller: marke,
      modell: kuerze(modell),
      farbe: weitere.length === 0 && farbe ? (FARBEN[farbe] ?? null) : null,
      rgb: liste(r, 'lighting').some((l) => l.includes('RGB')) ? true : null,
      daten,
    }
    return [{ roh: r, teil }]
  })
  if (kategorie === 'grafikkarte') ohneAusreisser(teile)

  const fertig = verschmelze(teile.map((t) => t.teil)).toSorted((a, b) => `${a.hersteller} ${a.modell}`.localeCompare(`${b.hersteller} ${b.modell}`, 'de', { numeric: true }))
  const ids = new Set<string>()
  for (const { id } of fertig) {
    if (ids.has(id)) throw new Error(`Die Kennung ${id} kommt zweimal vor. Dann braucht sie mehr als acht Zeichen.`)
    ids.add(id)
  }
  return fertig
}
