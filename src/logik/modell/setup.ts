import { z } from 'zod'
import { AUFLOESUNGEN, kategorieSchema, produktSchema, type Kategorie } from './produkt'

export const ZWECKE = ['gaming', 'office'] as const
export type Zweck = (typeof ZWECKE)[number]

export const SPIELE = ['cs2', 'valorant', 'fortnite', 'minecraft', 'gta5', 'cyberpunk'] as const
export type Spiel = (typeof SPIELE)[number]

/** Von niedrig nach hoch */
export const GRAFIKSTUFEN = ['niedrig', 'mittel', 'hoch'] as const
export type Grafikstufe = (typeof GRAFIKSTUFEN)[number]

export const PROGRAMME = ['browser', 'office', 'grosse-tabellen', 'video-anrufe', 'viele-gleichzeitig'] as const
export type Programm = (typeof PROGRAMME)[number]

/** Was das Budget abdecken soll. "pc" steht für alle Teile im Gehäuse. */
export const UMFANG = ['pc', 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem'] as const
export type UmfangTeil = (typeof UMFANG)[number]

const text = z.string().trim().min(1)
const cent = z.number().int().nonnegative()

export const gamingSchema = z.strictObject({
  spiele: z.array(z.enum(SPIELE)).min(1),
  aufloesung: z.enum(AUFLOESUNGEN),
  zielFps: z.number().int().positive(),
  grafik: z.enum(GRAFIKSTUFEN),
})

export const officeSchema = z.strictObject({
  programme: z.array(z.enum(PROGRAMME)).min(1),
  monitore: z.number().int().min(1).max(3),
  stundenProTag: z.number().positive().max(24),
})

export const vorliebenSchema = z.strictObject({
  leise: z.boolean(),
  klein: z.boolean(),
  rgb: z.enum(['ja', 'nein', 'egal']),
  farbe: z.enum(['schwarz', 'weiß', 'egal']),
  wlan: z.boolean(),
})

export const antwortenSchema = z
  .strictObject({
    budgetCent: z.number().int().positive(),
    umfang: z.array(z.enum(UMFANG)).min(1),
    /** Teile, die schon da sind. Sie kosten nichts, zählen aber bei der Kompatibilität mit. */
    vorhanden: z.array(produktSchema),
    zwecke: z.array(z.enum(ZWECKE)).min(1),
    gaming: gamingSchema.nullable(),
    office: officeSchema.nullable(),
    vorlieben: vorliebenSchema,
  })
  .refine((a) => !a.zwecke.includes('gaming') || a.gaming !== null, { path: ['gaming'], error: 'Angaben zu Gaming fehlen' })
  .refine((a) => !a.zwecke.includes('office') || a.office !== null, { path: ['office'], error: 'Angaben zu Office fehlen' })

export type Antworten = z.infer<typeof antwortenSchema>

/** Bleibt auf dem Gerät. Beim Teilen per Link wird genau dieser Block weggelassen. */
const privatSchema = z.strictObject({
  bezahltCent: cent.nullable(),
  kaufdatum: z.iso.date().nullable(),
  haendler: text.nullable(),
  garantieEnde: z.iso.date().nullable(),
  notiz: z.string().nullable(),
  /** Was das Teil nach eigener Einschätzung gebraucht noch wert ist */
  wertCent: cent.nullable(),
})

export const positionSchema = z.strictObject({
  id: text,
  kategorie: kategorieSchema,
  menge: z.number().int().positive(),
  teil: z.discriminatedUnion('art', [
    z.strictObject({ art: z.literal('katalog'), produktId: text }),
    z.strictObject({ art: z.literal('eigen'), produkt: produktSchema }),
  ]),
  status: z.enum(['will', 'bestellt', 'gekauft', 'habe']),
  /** Vom Nutzer festgelegt: "günstiger" und "stärker" lassen dieses Teil in Ruhe. */
  fixiert: z.boolean(),
  begruendung: text.nullable(),
  privat: privatSchema.optional(),
})
export type Position = z.infer<typeof positionSchema>

/** `ssd`, `ssd-2`, `ssd-3` … die erste, die noch frei ist */
export function freieId(kategorie: Kategorie, vergeben: Iterable<string>): string {
  const belegt = new Set(vergeben)
  for (let n = 1; ; n++) {
    const id = n === 1 ? kategorie : `${kategorie}-${n}`
    if (!belegt.has(id)) return id
  }
}

export const setupSchema = z.strictObject({
  version: z.literal(1),
  id: text,
  name: text,
  budgetCent: z.number().int().positive().nullable(),
  /** Spiele und Ziel für die FPS-Schätzung. `null`: Es soll nichts geschätzt werden. */
  gaming: gamingSchema.nullable().default(null),
  /** `null`, wenn das Setup ohne Assistent zusammengestellt wurde */
  antworten: antwortenSchema.nullable(),
  positionen: z.array(positionSchema),
})
export type Setup = z.infer<typeof setupSchema>
export type Gaming = z.infer<typeof gamingSchema>
export type Privat = z.infer<typeof privatSchema>
export const leereNotizen: Privat = { bezahltCent: null, kaufdatum: null, haendler: null, garantieEnde: null, notiz: null, wertCent: null }
