import { z } from 'zod'
import { produktVon, type Welt } from '../empfehlung'
import type { FpsTabellen } from '../fps'
import { kategorieSchema, preisSchema, type Produkt, type Setup } from '../modell'
import { chipsatzAus, pcieAus, stufeAus } from './lesen'

/** Nur das, worauf es beim Vergleichen ankommt. `null` heißt wie überall: nicht bekannt. */
export type Merkmale = Record<string, string | number | null>

const nr = z.string().regex(/^\d+$/)
const angebotSchema = z.strictObject({ nr, name: z.string().min(1), cent: preisSchema.shape.cent, merkmale: z.record(z.string(), z.union([z.string(), z.number(), z.null()])) })
export type Angebot = z.infer<typeof angebotSchema>

/** Der Aufbau von daten/markt.json, geschrieben von werkzeuge/markt */
export const marktSchema = z.partialRecord(kategorieSchema, z.strictObject({
  datum: preisSchema.shape.datum,
  /** Die günstigsten lieferbaren Neuteile, eines pro Merkmalsgruppe. Leer bei Arten, die sich nicht vergleichen lassen. */
  liste: z.array(angebotSchema),
  /** Teile aus der großen Teileliste, die es genau so zu kaufen gibt. Der Schlüssel ist ihre Kennung ohne "opendb-". */
  genau: z.record(z.string(), z.strictObject({ nr, cent: preisSchema.shape.cent })),
}))
export type Markt = z.infer<typeof marktSchema>

/** `null`: Diese Art lässt sich nicht sinnvoll vergleichen, oder das Entscheidende ist nicht bekannt. */
export function merkmaleVon(p: Produkt): Merkmale | null {
  switch (p.kategorie) {
    case 'cpu': return { chip: p.daten.chip, sockel: p.daten.sockel, kerne: p.daten.kerne }
    case 'grafikkarte': return { chip: p.daten.chip }
    case 'ram': return { typ: p.daten.typ, gb: p.daten.gbGesamt, module: p.daten.module }
    case 'ssd': return { anschluss: p.daten.anschluss, gb: p.daten.gb, pcie: pcieAus(p.modell) }
    case 'festplatte': return { gb: p.daten.gb }
    case 'mainboard': return { sockel: p.daten.sockel, ramTyp: p.daten.ramTyp, chipsatz: chipsatzAus(p.modell), format: p.daten.format }
    case 'netzteil': return { watt: p.daten.watt, format: p.daten.format, stufe: stufeAus(p.daten.effizienz ?? '') }
    case 'monitor': return { zoll: p.daten.zoll, aufloesung: p.daten.aufloesung, hz: p.daten.hz }
    default: return null
  }
}

type Regel = (mein: Merkmale, neu: Merkmale, t: FpsTabellen) => boolean

/** So viel langsamer darf ein vergleichbares Teil höchstens sein. */
const GLEICH_SCHNELL = 0.95

const gleich = (...felder: string[]): Regel => (mein, neu) => felder.every((f) => mein[f] != null && mein[f] === neu[f])
/** Weiß ich es von meinem Teil nicht, schließt es nichts aus. */
const fallsBekannt = (feld: string, passt: (mein: number | string, neu: number | string) => boolean): Regel => (mein, neu) => mein[feld] == null || (neu[feld] != null && passt(mein[feld], neu[feld]))
const zahl = (feld: string, passt: (mein: number, neu: number) => boolean): Regel => (mein, neu) => {
  const [a, b] = [mein[feld], neu[feld]]
  return typeof a === 'number' && typeof b === 'number' && passt(a, b)
}
const alle = (...regeln: Regel[]): Regel => (mein, neu, t) => regeln.every((r) => r(mein, neu, t))
/** Hersteller zählen 960, 1000 und 1024 GB gleichermaßen als 1 TB. */
const gleichGross = zahl('gb', (a, b) => b >= a * 0.93 && b <= a * 1.1)

const soSchnell = (wert: (chip: unknown, t: FpsTabellen) => number | undefined): Regel => (mein, neu, t) => {
  const [a, b] = [wert(mein.chip, t), wert(neu.chip, t)]
  return a !== undefined && b !== undefined && b >= a * GLEICH_SCHNELL
}
const prozessor = soSchnell((chip, t) => t.prozessoren.find((p) => p.chip === chip)?.index)
const karte = soSchnell((chip, t) => t.karten.find((k) => k.chip === chip)?.fhd)

const mindestens = (mein: number | string, neu: number | string) => neu >= mein
const gleichesFormat = fallsBekannt('format', (a, b) => a === b)

/** Je Art von streng nach locker. Es gilt die erste Regel, die etwas findet. Erklärt in docs/regeln.md. */
const REGELN: Partial<Record<Produkt['kategorie'], Regel[]>> = {
  cpu: [alle(prozessor, gleich('sockel')), prozessor, gleich('sockel', 'kerne')],
  grafikkarte: [karte],
  ram: [gleich('typ', 'gb', 'module'), gleich('typ', 'gb')],
  ssd: [alle(gleich('anschluss'), gleichGross, fallsBekannt('pcie', mindestens)), alle(gleich('anschluss'), gleichGross)],
  festplatte: [gleichGross],
  mainboard: [gleich('chipsatz', 'ramTyp', 'format'), gleich('chipsatz', 'ramTyp'), gleich('sockel', 'ramTyp', 'format'), gleich('sockel', 'ramTyp')],
  netzteil: [alle(zahl('watt', mindestens), gleichesFormat, fallsBekannt('stufe', mindestens)), alle(zahl('watt', mindestens), gleichesFormat)],
  monitor: [alle(zahl('zoll', (a, b) => Math.abs(a - b) <= 1), gleich('aufloesung'), zahl('hz', (a, b) => b >= a * GLEICH_SCHNELL))],
}

export type Neupreis = {
  /** katalog: von uns geprüft. genau: dasselbe Teil im Shop. vergleichbar: ein anderes, mindestens gleich gutes. */
  art: 'katalog' | 'genau' | 'vergleichbar'
  /** Für ein Stück */
  cent: number
  /** Wie das vergleichbare Teil heißt */
  name: string | null
  url: string
  datum: string
}

const adresse = (nummer: string) => `https://www.alternate.at/html/product/${nummer}`

/** Was dieses Teil heute neu kostet. Geschätzt wird nichts: Hinter jedem Betrag steht ein Angebot. */
export function neupreis(p: Produkt, markt: Markt | null, t: FpsTabellen): Neupreis | null {
  if (p.preis?.url && p.preis.haendler && !p.id.startsWith('opendb-') && !p.id.startsWith('eigen-')) return { art: 'katalog', cent: p.preis.cent, name: null, url: p.preis.url, datum: p.preis.datum }
  const im = markt?.[p.kategorie]
  if (!im) return null
  // Wer ein Teil aus der Suche umbenennt, meint ein anderes. Dann ist der Hersteller leer (siehe eigen).
  const genau = p.hersteller ? im.genau[p.id.replace(/^opendb-/, '')] : undefined
  if (genau) return { art: 'genau', cent: genau.cent, name: null, url: adresse(genau.nr), datum: im.datum }

  const mein = merkmaleVon(p)
  if (!mein) return null
  for (const regel of REGELN[p.kategorie] ?? []) {
    const passend = im.liste.filter((a) => regel(mein, a.merkmale, t))
    if (passend.length === 0) continue
    const a = passend.reduce((x, y) => (y.cent < x.cent ? y : x))
    return { art: 'vergleichbar', cent: a.cent, name: a.name, url: adresse(a.nr), datum: im.datum }
  }
  return null
}

/** Die Summe für ein ganzes Setup, mit Stückzahlen. `stand` ist der Tag, von dem der älteste Preis darin stammt. */
export function neupreise(setup: Setup, markt: Markt | null, welt: Welt): { summeCent: number; mit: number; ohne: number; stand: string | null } {
  const summe = { summeCent: 0, mit: 0, ohne: 0, stand: null as string | null }
  for (const p of setup.positionen) {
    const produkt = produktVon(p, welt)
    const neu = produkt && neupreis(produkt, markt, welt.fps)
    if (!neu) summe.ohne++
    else {
      summe.mit++
      summe.summeCent += neu.cent * p.menge
      if (summe.stand === null || neu.datum < summe.stand) summe.stand = neu.datum
    }
  }
  return summe
}
