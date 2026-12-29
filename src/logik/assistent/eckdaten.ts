import { AUFLOESUNG_NAMEN, AUFLOESUNGEN, MAINBOARD_FORMATE, type Kategorie } from '../modell'

/** Eine Frage zu einem Teil, das schon da ist. Jede darf unbeantwortet bleiben. */
export type Eckdatum = {
  feld: string
  frage: string
  hilfe?: string
  /** Ohne Optionen ist es ein Zahlenfeld. */
  optionen?: { wert: string; text: string }[]
  einheit?: string
  lies: (eingabe: string) => unknown
}

const zahl = (t: string) => {
  const n = Number(t.replace(',', '.'))
  return Number.isInteger(n) && n > 0 && n < 100_000 ? n : null
}
const wahl = (feld: string, frage: string, werte: string[], hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: werte.map((wert) => ({ wert, text: wert })), lies: (t) => t,
})
const jaNein = (feld: string, frage: string, hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: [{ wert: 'ja', text: 'Ja' }, { wert: 'nein', text: 'Nein' }], lies: (t) => t === 'ja',
})
const mass = (feld: string, frage: string, einheit: string, hilfe?: string): Eckdatum => ({ feld, frage, einheit, hilfe, lies: zahl })
const benannt = (feld: string, frage: string, namen: Record<string, string>, hilfe?: string): Eckdatum => ({
  feld, frage, hilfe, optionen: Object.entries(namen).map(([wert, text]) => ({ wert, text })), lies: (t) => t,
})

const SOCKEL = ['AM4', 'AM5', 'LGA1700', 'LGA1851']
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
      'ryzen-7-7800x3d': 'AMD Ryzen 7 7800X3D', 'ryzen-7-9800x3d': 'AMD Ryzen 7 9800X3D',
    }, 'Steht unter Windows im Task-Manager bei „Leistung“. Für andere Modelle können wir keine FPS schätzen.'),
    wahl('sockel', 'Welcher Sockel?', SOCKEL, 'Die Fassung am Mainboard. Sie muss genau passen.'),
    { ...wahl('ramTypen', 'Welcher Arbeitsspeicher passt dazu?', ['DDR4', 'DDR5']), lies: (t) => [t] },
    mass('kerne', 'Wie viele Kerne?', 'Kerne'),
    jaNein('grafik', 'Kann er allein ein Bild ausgeben?', 'Also ohne eigene Grafikkarte.'),
    jaNein('kuehlerDabei', 'Hast du einen passenden Kühler dafür?'),
  ],
  kuehler: [
    { ...wahl('sockel', 'Für welchen Sockel?', SOCKEL), lies: (t) => [t] },
    mass('hoeheMm', 'Wie hoch ist er?', 'mm'),
    mass('maxTdpW', 'Wie viel Wärme schafft er?', 'W', 'Oft als „TDP“ angegeben.'),
  ],
  mainboard: [
    wahl('sockel', 'Welcher Sockel?', SOCKEL, 'Die Fassung für den Prozessor.'),
    wahl('ramTyp', 'Welcher Arbeitsspeicher?', ['DDR4', 'DDR5']),
    wahl('format', 'Welches Format?', [...MAINBOARD_FORMATE], 'Die Größe der Platine. Von klein nach groß: ITX, µATX, ATX, E-ATX.'),
    jaNein('wlan', 'Ist WLAN eingebaut?'),
    mass('ramPlaetze', 'Wie viele RAM-Plätze?', 'Plätze'),
    mass('m2Plaetze', 'Wie viele M.2-Plätze für SSDs?', 'Plätze'),
  ],
  ram: [
    wahl('typ', 'Welcher Typ?', ['DDR4', 'DDR5']),
    mass('gbGesamt', 'Wie viel insgesamt?', 'GB'),
    mass('module', 'Wie viele Riegel?', 'Riegel'),
  ],
  grafikkarte: [
    benannt('chip', 'Welche Grafikkarte?', {
      'rtx-3050-6gb': 'GeForce RTX 3050 (6 GB)', 'rtx-3050-8gb': 'GeForce RTX 3050 (8 GB)', 'rtx-3060': 'GeForce RTX 3060',
      'rtx-5050': 'GeForce RTX 5050', 'rtx-5060': 'GeForce RTX 5060', 'rtx-5070': 'GeForce RTX 5070',
      'rtx-5070-ti': 'GeForce RTX 5070 Ti', 'rx-9070-xt': 'Radeon RX 9070 XT',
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
  ],
  monitor: [
    benannt('aufloesung', 'Welche Auflösung?', Object.fromEntries(AUFLOESUNGEN.map((a) => [a, AUFLOESUNG_NAMEN[a]]))),
    mass('hz', 'Wie viel Hertz?', 'Hz'),
    anschluesse('anschluesse', 'Welche Anschlüsse?'),
  ],
}
