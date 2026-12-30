import { z } from 'zod'
import { OPENDB, ausDatenbank } from '../datenbank'
import { leseLink, mitChip } from '../eigen'
import { freieId, gamingSchema, kategorieSchema, leeresProdukt, produktSchema, webadresse, type Kategorie, type Position, type Produkt, type Setup } from '../modell'

/**
 * Was in einem Link steht. Hier ist aufgezählt, was hinein darf: Neues im Setup bleibt draußen, bis es jemand
 * absichtlich dazuschreibt. Kurze Namen halten den Link kurz. Fehlt etwas, ist es unbekannt.
 */
const eigenSchema = z.strictObject({
  /** Hersteller, Modell, Farbe, RGB, technische Daten */
  h: z.string().max(60).optional(),
  m: z.string().trim().min(1).max(160),
  f: z.string().max(40).optional(),
  r: z.boolean().optional(),
  d: z.record(z.string().max(40), z.unknown()).optional(),
  /** Aus der Teile-Datenbank: Kennung und Datum */
  q: z.string().regex(/^[a-z0-9-]{1,40}$/).optional(),
  a: z.iso.date().optional(),
  /** Preis in Cent, sein Datum, Link zum Shop */
  c: z.number().int().positive().optional(),
  t: z.iso.date().optional(),
  u: webadresse.max(600).optional(),
})
const teilSchema = z.strictObject({
  k: kategorieSchema,
  /** Menge, wenn mehr als 1 */
  n: z.number().int().min(2).max(99).optional(),
  /** Ist schon vorhanden */
  h: z.literal(1).optional(),
  /** Entweder ein Produkt aus dem Katalog oder ein eigenes */
  p: z.string().min(1).max(80).optional(),
  e: eigenSchema.optional(),
}).refine((t) => (t.p === undefined) !== (t.e === undefined))
const geteiltSchema = z.strictObject({ v: z.literal(1), name: z.string().trim().min(1).max(60), g: gamingSchema.optional(), teile: z.array(teilSchema).max(60) })
type Eigenes = z.infer<typeof eigenSchema>
type Geteilt = z.infer<typeof geteiltSchema>

const DB = 'opendb-'

function kurzfassung(p: Produkt): Eigenes {
  const daten = Object.entries(p.daten).filter(([, wert]) => wert !== null)
  return {
    ...(p.hersteller && { h: p.hersteller.slice(0, 60) }),
    m: p.modell.slice(0, 160),
    ...(p.farbe !== null && { f: p.farbe.slice(0, 40) }),
    ...(p.rgb !== null && { r: p.rgb }),
    ...(daten.length > 0 && { d: Object.fromEntries(daten) }),
    ...(ausDatenbank(p) && p.id.startsWith(DB) && { q: p.id.slice(DB.length), a: p.quellen.find((q) => q.url === OPENDB.url)!.abgerufen }),
    ...(p.preis && { c: p.preis.cent, t: p.preis.datum, ...(p.preis.url && p.preis.url.length <= 600 && { u: p.preis.url }) }),
  }
}

function produktAus(kategorie: Kategorie, { h, m, f, r, d = {}, q, a, c, t, u }: Eigenes): Produkt | null {
  const leer = leeresProdukt(kategorie, 'leer')
  const shop = u === undefined ? null : leseLink(u)
  if (u !== undefined && !shop) return null
  const felder = [...(f === undefined ? [] : ['farbe']), ...(r === undefined ? [] : ['rgb']), ...Object.keys(d)]
  return produktSchema.safeParse({
    ...leer,
    id: q ? DB + q : leer.id,
    hersteller: h ?? '', modell: m, farbe: f ?? null, rgb: r ?? null,
    daten: { ...leer.daten, ...d },
    quellen: q && a ? [{ url: OPENDB.url, abgerufen: a, felder: felder.length > 0 ? felder : ['modell'] }] : [],
    // Der Händler kommt aus der Adresse. So kann ein fremder Link nicht vorgeben, zu einem bekannten Shop zu führen.
    preis: c && t ? { cent: c, datum: t, haendler: shop?.haendler ?? null, url: shop?.url ?? null, lieferbar: null } : null,
  }).data ?? null
}

export function alsText(setup: Setup): string {
  const teile = setup.positionen.map(({ kategorie, menge, status, teil }) => ({
    k: kategorie,
    ...(menge > 1 && { n: Math.min(menge, 99) }),
    ...(status === 'habe' && { h: 1 as const }),
    ...(teil.art === 'katalog' ? { p: teil.produktId } : { e: kurzfassung(teil.produkt) }),
  }))
  return JSON.stringify({ v: 1, name: setup.name.slice(0, 60), ...(setup.gaming && { g: setup.gaming }), teile } satisfies Geteilt)
}

/** Liest, was in einem Link stand. `null`, sobald irgendetwas nicht stimmt. */
export function ausText(text: string): Setup | null {
  let g: Geteilt
  try {
    g = geteiltSchema.parse(JSON.parse(text))
  } catch {
    return null
  }
  const positionen: Position[] = []
  for (const { k, n = 1, h, p, e } of g.teile) {
    const gelesen = e && produktAus(k, e)
    if (gelesen === null) return null
    const produkt = gelesen && mitChip(gelesen)
    positionen.push({
      id: freieId(k, positionen.map((x) => x.id)),
      kategorie: k,
      menge: n,
      teil: produkt ? { art: 'eigen', produkt } : { art: 'katalog', produktId: p! },
      status: h ? 'habe' : 'will',
      fixiert: true,
      begruendung: null,
    })
  }
  return { version: 1, id: 'geteilt', name: g.name, budgetCent: null, gaming: g.g ?? null, antworten: null, positionen }
}

/** Aus einem fremden Setup wird ein eigener Plan. Was der andere schon hat, muss man selbst noch kaufen. */
export const alsEigenes = (geteilt: Setup): Setup => ({
  ...geteilt, positionen: geteilt.positionen.map((p) => ({ ...p, status: 'will' as const, fixiert: true, begruendung: null })),
})
