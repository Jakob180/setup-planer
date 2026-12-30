import { z } from 'zod'
import { AUFLOESUNGEN, GRAFIKSTUFEN, SPIELE } from '../modell'

const quelle = z.url({ protocol: /^https$/ })
const spiel = z.enum(SPIELE)
const fps = z.number().positive()
const abgeleitet = z.strictObject({ erklaerung: z.string().min(1), quelle }).nullable()

export const spielSchema = z.strictObject({
  id: spiel,
  name: z.string(),
  /** Wie "niedrig", "mittel" und "hoch" in diesem Spiel heißen */
  stufen: z.record(z.enum(GRAFIKSTUFEN), z.string()),
  /** FPS-Grenze, die im Spiel selbst steckt */
  limit: z.strictObject({ fps, hinweis: z.string(), quelle }).nullable(),
})

export const messungSchema = z.strictObject({
  spiel,
  aufloesung: z.enum(AUFLOESUNGEN),
  grafik: z.enum(GRAFIKSTUFEN),
  chip: z.string(),
  fps,
  /** "mindestens": Nicht die Karte war die Bremse, sie könnte also mehr. */
  art: z.enum(['messwert', 'mindestens']),
  einstellung: z.string(),
  testprozessor: z.string().nullable(),
  hinweis: z.string().nullable(),
  quelle,
})

export const karteSchema = z.strictObject({
  chip: z.string(), name: z.string(), fhd: fps, wqhd: fps, uhd: fps, abgeleitet,
})

export const prozessorSchema = z.strictObject({
  chip: z.string(),
  name: z.string(),
  /** Spieleleistung in Prozent des schnellsten Prozessors der Tabelle (= 100) */
  index: z.number().positive().max(100),
  /** So viele FPS schafft der Prozessor höchstens, egal wie stark die Karte ist */
  grenzen: z.partialRecord(spiel, fps),
  /** Dasselbe, aber aus einem zweiten Test über einen gemeinsamen Prozessor umgerechnet */
  umgerechnet: z.partialRecord(spiel, fps).optional(),
  /** Verwandter Prozessor aus demselben Test. Von ihm rechnen wir um, was hier fehlt. */
  vergleich: z.string().optional(),
  abgeleitet,
})

export const fpsTabellenSchema = z.strictObject({
  spiele: z.array(spielSchema),
  messungen: z.array(messungSchema),
  karten: z.array(karteSchema),
  prozessoren: z.array(prozessorSchema),
  grenzenQuellen: z.partialRecord(spiel, quelle),
  /** Woher die beiden Leistungsindizes stammen */
  indexQuellen: z.strictObject({ karten: quelle, prozessoren: quelle }).optional(),
})

export type FpsTabellen = z.infer<typeof fpsTabellenSchema>
export type Messung = z.infer<typeof messungSchema>
