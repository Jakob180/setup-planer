import { ART_NAMEN, AUFLOESUNG_NAMEN, AUFLOESUNGEN, MAINBOARD_FORMATE, RAM_TYPEN, SYSTEM_NAMEN, WEBCAM_NAMEN, type Kategorie } from '../modell'

/** Eine Frage zu einem selbst eingetragenen Teil. Jede darf unbeantwortet bleiben. */
export type Eckdatum = {
  feld: string
  frage: string
  hilfe?: string
  /** Ohne Optionen ist es ein Zahlenfeld. */
  optionen?: { wert: string; text: string }[]
  einheit?: string
  /** Darf Nachkommastellen haben */
  komma?: true
  lies: (eingabe: string) => unknown
}

/** 4.000 heißt viertausend, 15,6 hat eine Nachkommastelle. */
const lesbar = (t: string) => Number(/^\d{1,3}(\.\d{3})+$/.test(t) ? t.replaceAll('.', '') : t.replace(',', '.'))
const kommazahl = (t: string) => {
  const n = lesbar(t)
  return n > 0 && n < 100_000 ? n : null
}
const zahl = (t: string) => {
  const n = kommazahl(t)
  return Number.isInteger(n) ? n : null
}
const wahl = (feld: string, frage: string, werte: string[], hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: werte.map((wert) => ({ wert, text: wert })), lies: (t) => t,
})
const jaNein = (feld: string, frage: string, hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: [{ wert: 'ja', text: 'Ja' }, { wert: 'nein', text: 'Nein' }], lies: (t) => t === 'ja',
})
const mass = (feld: string, frage: string, einheit: string, hilfe?: string): Eckdatum => ({ feld, frage, einheit, hilfe, lies: zahl })
const zoll = (feld: string, frage: string, hilfe?: string): Eckdatum => ({ feld, frage, einheit: 'Zoll', komma: true, hilfe, lies: kommazahl })
const benannt = (feld: string, frage: string, namen: Record<string, string>, hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: Object.entries(namen).map(([wert, text]) => ({ wert, text })), lies: (t) => t,
})

/**
 * LGA1151 gab es in zwei Fassungen, die nicht zusammenpassen, deshalb steht die Generation dabei.
 * https://www.intel.com/content/www/us/en/support/articles/000025694/processors.html
 */
const SOCKEL = ['AM4', 'AM5', 'LGA1851', 'LGA1700', 'LGA1200', 'LGA1151 (8. und 9. Generation)', 'LGA1151 (6. und 7. Generation)', 'LGA1150']
const AUSGANG: Record<string, string> = { hdmi: 'HDMI', displayport: 'DisplayPort', dvi: 'DVI', vga: 'VGA' }

const anschluesse = (feld: string, frage: string): Eckdatum => ({
  feld,
  frage,
  optionen: [{ wert: 'hdmi+displayport', text: 'HDMI und DisplayPort' }, ...Object.entries(AUSGANG).map(([wert, text]) => ({ wert, text: `Nur ${text}` }))],
  lies: (t) => t.split('+').map((typ) => ({ typ, anzahl: 1 })),
})

export const ECKDATEN: Partial<Record<Kategorie, Eckdatum[]>> = {
  cpu: [
    benannt('chip', 'Welcher Prozessor?', {
      'ryzen-5-5600': 'AMD Ryzen 5 5600', 'ryzen-5-7600x': 'AMD Ryzen 5 7600X', 'ryzen-5-9600x': 'AMD Ryzen 5 9600X',
      'ryzen-7-5800x3d': 'AMD Ryzen 7 5800X3D', 'ryzen-7-7700x': 'AMD Ryzen 7 7700X', 'ryzen-7-7800x3d': 'AMD Ryzen 7 7800X3D',
      'ryzen-7-9700x': 'AMD Ryzen 7 9700X', 'ryzen-7-9800x3d': 'AMD Ryzen 7 9800X3D', 'ryzen-9-7950x': 'AMD Ryzen 9 7950X',
      'ryzen-9-7950x3d': 'AMD Ryzen 9 7950X3D', 'ryzen-9-9950x': 'AMD Ryzen 9 9950X', 'core-ultra-9-285k': 'Intel Core Ultra 9 285K',
      'core-i9-12900k': 'Intel Core i9-12900K', 'core-i9-14900k': 'Intel Core i9-14900K',
    }, 'Steht unter Windows im Task-Manager bei „Leistung“. Für andere Modelle können wir keine FPS schätzen.'),
    wahl('sockel', 'Welcher Sockel?', SOCKEL, 'Die Fassung am Mainboard. Sie muss genau passen.'),
    { ...wahl('ramTypen', 'Welcher Arbeitsspeicher passt dazu?', [...RAM_TYPEN]), lies: (t) => [t] },
    mass('kerne', 'Wie viele Kerne?', 'Kerne'),
    jaNein('grafik', 'Kann er allein ein Bild ausgeben?', 'Also ohne eigene Grafikkarte.'),
    jaNein('kuehlerDabei', 'Ist ein passender Kühler dabei?'),
  ],
  kuehler: [
    { ...wahl('sockel', 'Für welchen Sockel?', SOCKEL), lies: (t) => [t] },
    mass('hoeheMm', 'Wie hoch ist er?', 'mm'),
    mass('maxTdpW', 'Wie viel Wärme schafft er?', 'W', 'Oft als „TDP“ angegeben.'),
  ],
  mainboard: [
    wahl('sockel', 'Welcher Sockel?', SOCKEL, 'Die Fassung für den Prozessor.'),
    wahl('ramTyp', 'Welcher Arbeitsspeicher?', [...RAM_TYPEN]),
    wahl('format', 'Welches Format?', [...MAINBOARD_FORMATE], 'Die Größe der Platine. Von klein nach groß: ITX, µATX, ATX, E-ATX.'),
    jaNein('wlan', 'Ist WLAN eingebaut?'),
    mass('ramPlaetze', 'Wie viele RAM-Plätze?', 'Plätze'),
    mass('m2Plaetze', 'Wie viele M.2-Plätze für SSDs?', 'Plätze'),
    mass('sataPlaetze', 'Wie viele SATA-Anschlüsse?', 'Anschlüsse', 'Für Festplatten und 2,5-Zoll-SSDs.'),
  ],
  ram: [
    wahl('typ', 'Welcher Typ?', [...RAM_TYPEN]),
    mass('gbGesamt', 'Wie viel insgesamt?', 'GB'),
    mass('module', 'Wie viele Riegel?', 'Riegel'),
  ],
  grafikkarte: [
    benannt('chip', 'Welche Grafikkarte?', {
      'rtx-3050-6gb': 'GeForce RTX 3050 (6 GB)', 'rtx-3050-8gb': 'GeForce RTX 3050 (8 GB)', 'rtx-3060': 'GeForce RTX 3060 (12 GB)',
      'rtx-3060-ti': 'GeForce RTX 3060 Ti', 'rtx-3070': 'GeForce RTX 3070', 'rtx-3070-ti': 'GeForce RTX 3070 Ti', 'rtx-3080': 'GeForce RTX 3080 (10 GB)',
      'rtx-3080-ti': 'GeForce RTX 3080 Ti', 'rtx-3090': 'GeForce RTX 3090', 'rtx-3090-ti': 'GeForce RTX 3090 Ti', 'rtx-4060': 'GeForce RTX 4060',
      'rtx-4060-ti-16gb': 'GeForce RTX 4060 Ti (16 GB)', 'rtx-4060-ti-8gb': 'GeForce RTX 4060 Ti (8 GB)', 'rtx-4070': 'GeForce RTX 4070',
      'rtx-4070-super': 'GeForce RTX 4070 Super', 'rtx-4070-ti': 'GeForce RTX 4070 Ti', 'rtx-4070-ti-super': 'GeForce RTX 4070 Ti Super',
      'rtx-4080': 'GeForce RTX 4080', 'rtx-4080-super': 'GeForce RTX 4080 Super', 'rtx-4090': 'GeForce RTX 4090', 'rtx-5050': 'GeForce RTX 5050',
      'rtx-5060': 'GeForce RTX 5060', 'rtx-5060-ti-16gb': 'GeForce RTX 5060 Ti (16 GB)', 'rtx-5060-ti-8gb': 'GeForce RTX 5060 Ti (8 GB)',
      'rtx-5070': 'GeForce RTX 5070', 'rtx-5070-ti': 'GeForce RTX 5070 Ti', 'rtx-5080': 'GeForce RTX 5080', 'rtx-5090': 'GeForce RTX 5090',
      'rx-6600': 'Radeon RX 6600', 'rx-6600-xt': 'Radeon RX 6600 XT', 'rx-6650-xt': 'Radeon RX 6650 XT', 'rx-6700-xt': 'Radeon RX 6700 XT',
      'rx-6750-xt': 'Radeon RX 6750 XT', 'rx-6800-xt': 'Radeon RX 6800 XT', 'rx-6900-xt': 'Radeon RX 6900 XT', 'rx-6950-xt': 'Radeon RX 6950 XT',
      'rx-7600': 'Radeon RX 7600', 'rx-7700-xt': 'Radeon RX 7700 XT', 'rx-7800-xt': 'Radeon RX 7800 XT', 'rx-7900-xt': 'Radeon RX 7900 XT',
      'rx-7900-xtx': 'Radeon RX 7900 XTX', 'rx-9060-xt-16gb': 'Radeon RX 9060 XT (16 GB)', 'rx-9060-xt-8gb': 'Radeon RX 9060 XT (8 GB)',
      'rx-9070': 'Radeon RX 9070', 'rx-9070-gre': 'Radeon RX 9070 GRE', 'rx-9070-xt': 'Radeon RX 9070 XT', 'arc-b570': 'Intel Arc B570',
      'arc-b580': 'Intel Arc B580',
    }, 'Für andere Karten können wir keine FPS schätzen.'),
    mass('laengeMm', 'Wie lang ist sie?', 'mm'),
    mass('netzteilMinW', 'Welches Netzteil empfiehlt der Hersteller?', 'W'),
  ],
  ssd: [
    benannt('anschluss', 'Welche Bauform?', { 'm2-pcie': 'M.2, flacher Riegel (PCIe)', 'm2-sata': 'M.2, flacher Riegel (SATA)', sata: '2,5 Zoll mit Kabel (SATA)' }),
    mass('gb', 'Wie groß?', 'GB'),
  ],
  netzteil: [mass('watt', 'Wie viel Leistung?', 'W'), wahl('format', 'Welches Format?', ['ATX', 'SFX'], 'ATX ist die übliche Größe.'), mass('laengeMm', 'Wie lang ist es?', 'mm')],
  gehaeuse: [
    wahl('mainboardFormat', 'Größtes passendes Mainboard?', [...MAINBOARD_FORMATE]),
    mass('grafikkarteMaxMm', 'Platz für die Grafikkarte?', 'mm'),
    mass('kuehlerMaxMm', 'Platz für den Kühler?', 'mm'),
    wahl('netzteilFormat', 'Welches Netzteil passt?', ['ATX', 'SFX']),
    mass('festplattenPlaetze', 'Wie viele Plätze für Festplatten?', 'Plätze', 'Gemeint sind große Festplatten mit 3,5 Zoll.'),
  ],
  monitor: [
    zoll('zoll', 'Wie groß ist er?', 'Die Diagonale des Bildes.'),
    benannt('aufloesung', 'Welche Auflösung?', Object.fromEntries(AUFLOESUNGEN.map((a) => [a, AUFLOESUNG_NAMEN[a]]))),
    mass('hz', 'Wie viel Hertz?', 'Hz'),
    anschluesse('anschluesse', 'Welche Anschlüsse?'),
  ],
  laptop: [
    zoll('zoll', 'Wie groß ist der Bildschirm?'),
    mass('ramGb', 'Wie viel Arbeitsspeicher?', 'GB'),
    mass('ssdGb', 'Wie groß ist die SSD?', 'GB'),
    mass('kerne', 'Wie viele Kerne hat der Prozessor?', 'Kerne'),
    mass('vramGb', 'Wie viel Grafikspeicher?', 'GB', 'Nur bei einer eigenen Grafikkarte.'),
    benannt('system', 'Welches Betriebssystem?', { windows: SYSTEM_NAMEN.windows, macos: SYSTEM_NAMEN.macos, linux: SYSTEM_NAMEN.linux, ohne: 'Keines' }),
    {
      ...anschluesse('bildAusgaenge', 'Woran lässt sich ein Monitor anschließen?'),
      optionen: [{ wert: 'hdmi', text: 'HDMI' }, { wert: 'usb-c', text: 'USB-C mit Bild' }, { wert: 'hdmi+usb-c', text: 'HDMI und USB-C mit Bild' }],
      hilfe: 'Nicht jede USB-C-Buchse kann ein Bild ausgeben. Das steht im Datenblatt.',
    },
  ],
  nas: [mass('schaechte', 'Wie viele Festplatten passen hinein?', 'Festplatten'), mass('ramGb', 'Wie viel Arbeitsspeicher?', 'GB')],
  festplatte: [mass('gb', 'Wie groß?', 'GB', '1 TB sind 1.000 GB.'), jaNein('dauerbetrieb', 'Ist sie für Dauerbetrieb gemacht?', 'Zum Beispiel WD Red Plus oder Seagate IronWolf.')],
  lautsprecher: [
    { ...benannt('anschluesse', 'Womit schließt du sie an?', { klinke: 'Klinke, 3,5 mm', usb: 'USB', bluetooth: 'Bluetooth' }), lies: (t) => [t] },
    mass('watt', 'Wie viel Leistung?', 'W'),
  ],
  mikrofon: [benannt('anschluss', 'Welcher Anschluss?', { usb: 'USB', xlr: 'XLR' }, 'Für XLR brauchst du zusätzlich ein Audio-Interface.')],
  webcam: [benannt('aufloesung', 'Welche Auflösung?', WEBCAM_NAMEN), jaNein('mikrofon', 'Ist ein Mikrofon eingebaut?')],
  tisch: [
    mass('breiteCm', 'Wie breit ist er?', 'cm'), mass('tiefeCm', 'Wie tief ist er?', 'cm'),
    jaNein('stehhoehe', 'Lässt er sich zum Stehen hochfahren?'), mass('maxLastKg', 'Wie viel trägt er?', 'kg'),
  ],
  stuhl: [
    jaNein('lordose', 'Stützt er den unteren Rücken?'),
    benannt('armlehnen', 'Welche Armlehnen?', { ohne: 'Keine', fest: 'Fest', verstellbar: 'Verstellbar' }),
    mass('maxLastKg', 'Für wie viel Gewicht ist er gemacht?', 'kg'),
  ],
  licht: [benannt('art', 'Was für ein Licht ist es?', ART_NAMEN.licht), jaNein('dimmbar', 'Lässt es sich dimmen?')],
  netzwerk: [
    benannt('art', 'Was für ein Gerät ist es?', ART_NAMEN.netzwerk),
    { ...benannt('wlanStandard', 'Welches WLAN?', { 4: 'WLAN 4 (n)', 5: 'WLAN 5 (ac)', 6: 'WLAN 6 (ax)', 7: 'WLAN 7 (be)' }), lies: Number },
    mass('lanPlaetze', 'Wie viele Buchsen für Netzwerkkabel?', 'Buchsen'),
  ],
  tasche: [benannt('art', 'Was für eine Tasche ist es?', ART_NAMEN.tasche), zoll('maxZoll', 'Bis zu welcher Laptopgröße?')],
  kabel: [benannt('art', 'Welches Kabel?', ART_NAMEN.kabel), mass('laengeCm', 'Wie lang ist es?', 'cm')],
  zubehoer: [benannt('art', 'Was ist es?', ART_NAMEN.zubehoer), zoll('maxZoll', 'Bis zu welcher Monitorgröße?', 'Nur bei einem Monitorarm.')],
}
