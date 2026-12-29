import { z } from 'zod'
import { AUFLOESUNGEN, kategorieSchema, produktSchema } from './produkt'

export const ZWECKE = ['gaming', 'office', 'schule', 'programmieren', 'video', 'streaming', 'server'] as const
export type Zweck = (typeof ZWECKE)[number]

export const SPIELE = ['cs2', 'valorant', 'fortnite', 'minecraft', 'gta5', 'cyberpunk'] as const
export type Spiel = (typeof SPIELE)[number]

/** Von niedrig nach hoch */
export const GRAFIKSTUFEN = ['niedrig', 'mittel', 'hoch'] as const
export type Grafikstufe = (typeof GRAFIKSTUFEN)[number]

export const PROGRAMME = ['browser', 'office', 'grosse-tabellen', 'video-anrufe', 'viele-gleichzeitig'] as const
export type Programm = (typeof PROGRAMME)[number]

export const FAECHER = ['texte', 'programmieren', 'medien', 'cad'] as const
export type Fach = (typeof FAECHER)[number]

export const PROGRAMMIER_ARTEN = ['web', 'apps', 'spiele', 'container', 'ki'] as const
export type ProgrammierArt = (typeof PROGRAMMIER_ARTEN)[number]

export const VIDEO_ARTEN = ['foto', 'video-fhd', 'video-4k'] as const
export type VideoArt = (typeof VIDEO_ARTEN)[number]

export const DIENSTE = ['dateien', 'backup', 'medien', 'smart-home', 'container', 'spieleserver'] as const
export type Dienst = (typeof DIENSTE)[number]
/** Zu jeder Größe gibt es eine einzelne Festplatte, die sie ganz fasst. */
export const SPEICHER_TB = [2, 4, 8, 12] as const

/** Was das Budget abdecken soll. "pc" steht für den Rechner: alle Teile im Gehäuse oder ein Laptop. */
export const UMFANG = [
  'pc', 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem',
  'lautsprecher', 'mikrofon', 'webcam', 'tisch', 'stuhl', 'licht', 'netzwerk', 'tasche',
] as const
export type UmfangTeil = (typeof UMFANG)[number]

const text = z.string().trim().min(1)
const cent = z.number().int().nonnegative()

export const gamingSchema = z.strictObject({
  spiele: z.array(z.enum(SPIELE)).min(1),
  aufloesung: z.enum(AUFLOESUNGEN),
  zielFps: z.number().int().positive(),
  grafik: z.enum(GRAFIKSTUFEN),
})

/** Fragen zum Schreibtisch. Sie stehen bei jedem Zweck, für den man dort arbeitet. */
const arbeitsplatz = {
  monitore: z.number().int().min(1).max(3),
  stundenProTag: z.number().positive().max(24),
}

export const officeSchema = z.strictObject({ programme: z.array(z.enum(PROGRAMME)).min(1), ...arbeitsplatz })
export const schuleSchema = z.strictObject({
  faecher: z.array(z.enum(FAECHER)).min(1),
  /** Der Rechner ist fast jeden Tag in der Tasche. */
  unterwegs: z.boolean(),
})
export const programmierenSchema = z.strictObject({ arten: z.array(z.enum(PROGRAMMIER_ARTEN)).min(1), ...arbeitsplatz })
export const videoSchema = z.strictObject({ arten: z.array(z.enum(VIDEO_ARTEN)).min(1) })
export const streamingSchema = z.strictObject({ kamera: z.boolean() })
export const serverSchema = z.strictObject({
  dienste: z.array(z.enum(DIENSTE)).min(1),
  /** So viel soll am Ende nutzbar sein, auch bei doppelter Speicherung. */
  speicherTb: z.literal(SPEICHER_TB),
  ausfallsicher: z.boolean(),
  /** Eigenes, sparsames Gerät, das durchläuft, oder der geplante PC */
  geraet: z.enum(['nas', 'pc']),
})

export const vorliebenSchema = z.strictObject({
  leise: z.boolean(),
  klein: z.boolean(),
  rgb: z.enum(['ja', 'nein', 'egal']),
  farbe: z.enum(['schwarz', 'weiß', 'egal']),
  wlan: z.boolean(),
  geraet: z.enum(['pc', 'laptop']).default('pc'),
})

/** Kam nach den ersten Setups dazu. Fehlt es, war der Zweck damals nicht wählbar. */
const spaeter = <S extends z.ZodType>(schema: S) => schema.nullable().default(null)

const FEHLT: Record<Zweck, string> = {
  gaming: 'Angaben zu Gaming fehlen', office: 'Angaben zu Office fehlen', schule: 'Angaben zu Schule fehlen', programmieren: 'Angaben zum Programmieren fehlen',
  video: 'Angaben zu Video und Foto fehlen', streaming: 'Angaben zum Streaming fehlen', server: 'Angaben zum Server fehlen',
}

export const antwortenSchema = z
  .strictObject({
    budgetCent: z.number().int().positive(),
    umfang: z.array(z.enum(UMFANG)).min(1),
    /** Teile, die schon da sind. Sie kosten nichts, zählen aber bei der Kompatibilität mit. */
    vorhanden: z.array(produktSchema),
    zwecke: z.array(z.enum(ZWECKE)).min(1),
    gaming: gamingSchema.nullable(),
    office: officeSchema.nullable(),
    schule: spaeter(schuleSchema),
    programmieren: spaeter(programmierenSchema),
    video: spaeter(videoSchema),
    streaming: spaeter(streamingSchema),
    server: spaeter(serverSchema),
    vorlieben: vorliebenSchema,
  })
  .superRefine((a, ctx) => {
    for (const zweck of a.zwecke) if (a[zweck] === null) ctx.addIssue({ code: 'custom', path: [zweck], message: FEHLT[zweck] })
  })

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
export function freieId(stamm: string, vergeben: Iterable<string>): string {
  const belegt = new Set(vergeben)
  for (let n = 1; ; n++) {
    const id = n === 1 ? stamm : `${stamm}-${n}`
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
