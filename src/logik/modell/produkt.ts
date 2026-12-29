import { z } from 'zod'

/**
 * Grundregel für alle Produktdaten: Was nicht belegt ist, steht als `null` da.
 * `null` heißt "wissen wir nicht" und führt später zu "nicht prüfbar", nie zu "passt".
 */

const datum = z.iso.date()
const text = z.string().trim().min(1)
const ganzzahl = z.number().int().positive()
const anzahl = z.number().int().nonnegative()
export const webadresse = z.url({ protocol: /^https$/ })

export const RAM_TYPEN = ['DDR3', 'DDR4', 'DDR5'] as const
/** Von klein nach groß. Ein Gehäuse nimmt sein größtes Format und alle kleineren. */
export const MAINBOARD_FORMATE = ['ITX', 'µATX', 'ATX', 'E-ATX'] as const
export const NETZTEIL_FORMATE = ['ATX', 'SFX'] as const
export const BILD_TYPEN = ['hdmi', 'displayport', 'dvi', 'vga', 'usb-c'] as const
export const AUFLOESUNGEN = ['fhd', 'wqhd', 'uhd'] as const

export type RamTyp = (typeof RAM_TYPEN)[number]
export type MainboardFormat = (typeof MAINBOARD_FORMATE)[number]
export type BildTyp = (typeof BILD_TYPEN)[number]
export type Aufloesung = (typeof AUFLOESUNGEN)[number]

const ramTyp = z.enum(RAM_TYPEN)
const bildAnschluesse = z.array(z.strictObject({ typ: z.enum(BILD_TYPEN), anzahl: ganzzahl }))
export type BildAnschluesse = z.infer<typeof bildAnschluesse>

/** Technische Felder je Kategorie, hier noch ohne `null`. Das kommt unten für alle auf einmal dazu. */
const felder = {
  cpu: {
    /** Schlüssel in die FPS-Tabellen, z. B. "ryzen-5-9600x" */
    chip: text,
    sockel: text,
    ramTypen: z.array(ramTyp).min(1),
    tdpW: ganzzahl,
    /** Höchste Leistungsaufnahme laut Hersteller */
    maxW: ganzzahl,
    kerne: ganzzahl,
    grafik: z.boolean(),
    kuehlerDabei: z.boolean(),
  },
  kuehler: { sockel: z.array(text).min(1), hoeheMm: ganzzahl, maxTdpW: ganzzahl },
  mainboard: {
    sockel: text,
    ramTyp,
    ramPlaetze: ganzzahl,
    ramMaxGb: ganzzahl,
    format: z.enum(MAINBOARD_FORMATE),
    m2Plaetze: anzahl,
    wlan: z.boolean(),
    bildAusgaenge: bildAnschluesse,
  },
  ram: { typ: ramTyp, module: ganzzahl, gbProModul: ganzzahl, gbGesamt: ganzzahl, mts: ganzzahl },
  grafikkarte: {
    chip: text,
    vramGb: ganzzahl,
    laengeMm: ganzzahl,
    verbrauchW: ganzzahl,
    /** Netzteil-Empfehlung des Herstellers */
    netzteilMinW: ganzzahl,
    anschluesse: bildAnschluesse,
  },
  ssd: { anschluss: z.enum(['m2-pcie', 'm2-sata', 'sata']), gb: ganzzahl, leseMbs: ganzzahl },
  netzteil: { watt: ganzzahl, format: z.enum(NETZTEIL_FORMATE), laengeMm: ganzzahl, effizienz: text },
  gehaeuse: {
    mainboardFormat: z.enum(MAINBOARD_FORMATE),
    grafikkarteMaxMm: ganzzahl,
    kuehlerMaxMm: ganzzahl,
    netzteilFormat: z.enum(NETZTEIL_FORMATE),
    netzteilMaxMm: ganzzahl,
    volumenL: ganzzahl,
  },
  monitor: {
    zoll: z.number().positive(),
    aufloesung: z.enum(AUFLOESUNGEN),
    hz: ganzzahl,
    panel: text,
    anschluesse: bildAnschluesse,
    hoehenverstellbar: z.boolean(),
  },
  tastatur: { verbindung: z.enum(['kabel', 'funk']), layout: text },
  maus: { verbindung: z.enum(['kabel', 'funk']), dpi: ganzzahl },
  headset: { anschluss: z.enum(['usb', 'klinke', 'funk']), mikrofon: z.boolean() },
  betriebssystem: { sprache: text },
}

export type Kategorie = keyof typeof felder
export const KATEGORIEN = Object.keys(felder) as Kategorie[]
/** Kategorien, die zum PC selbst gehören */
export const PC_TEILE: Kategorie[] = ['cpu', 'kuehler', 'mainboard', 'ram', 'grafikkarte', 'ssd', 'netzteil', 'gehaeuse']
/** Davon darf ein Setup mehrere verschiedene haben. Von allem anderen gibt es genau eines. */
export const MEHRFACH: Kategorie[] = ['ram', 'ssd', 'monitor']
export const kategorieSchema = z.enum(KATEGORIEN as [Kategorie, ...Kategorie[]])

export const preisSchema = z.strictObject({
  cent: ganzzahl,
  datum,
  /** Nur bei selbst eingetragenen Preisen leer. Im Katalog sind Händler und Link Pflicht (tests/daten.test.ts). */
  haendler: text.nullable(),
  url: webadresse.nullable(),
  lieferbar: z.boolean().nullable(),
})
export type Preis = z.infer<typeof preisSchema>

const quelleSchema = z.strictObject({ url: webadresse, abgerufen: datum, felder: z.array(text).min(1) })
export type Quelle = z.infer<typeof quelleSchema>

type MitNull<S extends z.ZodRawShape> = { [K in keyof S]: z.ZodNullable<S[K]> }

function mitNull<S extends z.ZodRawShape>(form: S) {
  const eintraege = Object.entries(form).map(([name, s]) => [name, z.nullable(s)])
  return z.strictObject(Object.fromEntries(eintraege) as MitNull<S>)
}

function produktArt<K extends Kategorie>(kategorie: K) {
  return z.strictObject({
    id: z.string().regex(/^[a-z0-9-]+$/, 'nur Kleinbuchstaben, Ziffern und Bindestriche'),
    kategorie: z.literal(kategorie),
    hersteller: z.string(),
    modell: text,
    preis: preisSchema.nullable(),
    quellen: z.array(quelleSchema),
    farbe: text.nullable(),
    rgb: z.boolean().nullable(),
    daten: mitNull(felder[kategorie]),
  })
}

export const produktSchema = z.discriminatedUnion('kategorie', [
  produktArt('cpu'),
  produktArt('kuehler'),
  produktArt('mainboard'),
  produktArt('ram'),
  produktArt('grafikkarte'),
  produktArt('ssd'),
  produktArt('netzteil'),
  produktArt('gehaeuse'),
  produktArt('monitor'),
  produktArt('tastatur'),
  produktArt('maus'),
  produktArt('headset'),
  produktArt('betriebssystem'),
])

export type Produkt = z.infer<typeof produktSchema>
export type ProduktVon<K extends Kategorie> = Extract<Produkt, { kategorie: K }>
export type DatenVon<K extends Kategorie> = ProduktVon<K>['daten']

/** Ein Teil, das der Nutzer schon hat: Bekanntes wird eingetragen, der Rest bleibt unbekannt. */
export function leeresProdukt<K extends Kategorie>(
  kategorie: K,
  name: string,
  bekannt: Partial<DatenVon<K>> = {},
): ProduktVon<K> {
  const leer = Object.fromEntries(Object.keys(felder[kategorie]).map((feld) => [feld, null]))
  return produktSchema.parse({
    id: `eigen-${kategorie}`,
    kategorie,
    hersteller: '',
    modell: name,
    preis: null,
    quellen: [],
    farbe: null,
    rgb: null,
    daten: { ...leer, ...bekannt },
  }) as ProduktVon<K>
}
