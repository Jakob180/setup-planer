import { z } from 'zod'
import { suchname } from '../datenbank'
import { preisSchema, type Preis, type Produkt } from '../modell'

const tagespreisSchema = z.strictObject({
  cent: preisSchema.shape.cent,
  datum: preisSchema.shape.datum,
  lieferbar: preisSchema.shape.lieferbar,
  /** Der Preis im Shop ist stark gesprungen. Er gilt erst, wenn er am nächsten Tag noch so dasteht. */
  auffaellig: z.strictObject({ cent: preisSchema.shape.cent, datum: preisSchema.shape.datum }).optional(),
})
/**
 * Der Aufbau von daten/preise.json. Nur über diese Datei kommen neue Preise ins Programm, geschrieben wird sie von
 * werkzeuge/preise/hole.ts. Eine offizielle Shop-Schnittstelle würde später dieselbe Datei schreiben.
 */
export const tagespreiseSchema = z.strictObject({ stand: preisSchema.shape.datum, preise: z.record(z.string(), tagespreisSchema) })
export type Tagespreis = z.infer<typeof tagespreisSchema>
export type Tagespreise = z.infer<typeof tagespreiseSchema>

/** Legt die täglich abgerufenen Preise über den Katalog. Ein später von Hand eingetragener Preis gewinnt. */
export const mitTagespreisen = (katalog: Produkt[], { preise }: Tagespreise): Produkt[] =>
  katalog.map((p) => {
    const tag = preise[p.id]
    return p.preis && tag && tag.datum >= p.preis.datum ? { ...p, preis: { ...p.preis, cent: tag.cent, datum: tag.datum, lieferbar: tag.lieferbar } } : p
  })

/** Produkte, bei denen im Shop gerade ein stark anderer Preis steht, den wir noch nicht übernommen haben */
export const auffaelligePreise = ({ preise }: Tagespreise): Map<string, number> =>
  new Map(Object.entries(preise).flatMap(([id, p]) => (p.auffaellig ? [[id, p.auffaellig.cent] as const] : [])))

const TAG_MS = 24 * 60 * 60 * 1000
export const PREIS_GILT_TAGE = 30

/** Beide Daten im Format JJJJ-MM-TT */
export function preisAlterTage(preis: Preis, heute: string): number {
  return Math.round((Date.parse(heute) - Date.parse(preis.datum)) / TAG_MS)
}

export function preisVeraltet(preis: Preis, heute: string): boolean {
  return preisAlterTage(preis, heute) > PREIS_GILT_TAGE
}

/** Suche bei einem Preisvergleich. Nur ein Link: Wir rufen dort nichts ab, das ist nicht erlaubt. */
export const preissuche = (p: Produkt) => `https://geizhals.at/?fs=${encodeURIComponent(suchname(p))}`
