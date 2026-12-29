import { z } from 'zod'
import {
  KATEGORIE_NAMEN, UMFANG, ZWECKE, antwortenSchema, gamingSchema, kategorieSchema, leeresProdukt, officeSchema, vorliebenSchema,
  type Antworten, type Kategorie, type Produkt,
} from '../modell'
import { leseEuro } from './budget'
import { ECKDATEN } from './eckdaten'

export { leseEuro } from './budget'
export { ECKDATEN, type Eckdatum } from './eckdaten'

/** Was im Assistenten gerade ausgefüllt ist. Darf unvollständig sein, anders als `Antworten`. */
export const entwurfSchema = z.strictObject({
  budget: z.string(),
  umfang: z.array(z.enum(UMFANG)),
  vorhanden: z.array(z.strictObject({ kategorie: kategorieSchema, name: z.string(), eckdaten: z.record(z.string(), z.string()) })),
  zwecke: z.array(z.enum(ZWECKE)),
  gaming: z.strictObject({ ...gamingSchema.shape, spiele: z.array(gamingSchema.shape.spiele.element) }),
  office: z.strictObject({ ...officeSchema.shape, programme: z.array(officeSchema.shape.programme.element) }),
  vorlieben: vorliebenSchema,
})
export type Entwurf = z.infer<typeof entwurfSchema>
export type VorhandenesTeil = Entwurf['vorhanden'][number]

export const leererEntwurf: Entwurf = {
  budget: '',
  umfang: ['pc', 'monitor', 'tastatur', 'maus', 'betriebssystem'],
  vorhanden: [],
  zwecke: [],
  gaming: { spiele: [], aufloesung: 'fhd', zielFps: 144, grafik: 'mittel' },
  office: { programme: ['browser', 'office'], monitore: 1, stundenProTag: 4 },
  vorlieben: { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true },
}

export type SchrittName = 'budget' | 'vorhanden' | 'zweck' | 'gaming' | 'office' | 'vorlieben'

/** Nur die Schritte, die zu den bisherigen Antworten passen */
export function schritte(e: Entwurf): SchrittName[] {
  return ['budget', 'vorhanden', 'zweck', ...(['gaming', 'office'] as const).filter((z) => e.zwecke.includes(z)), 'vorlieben']
}

/** Was in diesem Schritt noch fehlt, in einem Satz. `null`, wenn alles da ist. */
export function pruefeSchritt(schritt: SchrittName, e: Entwurf): string | null {
  switch (schritt) {
    case 'budget':
      if (leseEuro(e.budget) === null) return 'Trag dein Budget als Betrag ein, zum Beispiel 1.500.'
      return e.umfang.length === 0 ? 'Wähle mindestens eine Sache, die im Budget enthalten sein soll.' : null
    case 'zweck':
      return e.zwecke.length === 0 ? 'Wähle mindestens einen Zweck.' : null
    case 'gaming':
      return e.gaming.spiele.length === 0 ? 'Wähle mindestens ein Spiel, danach richtet sich die Leistung.' : null
    case 'office':
      return e.office.programme.length === 0 ? 'Wähle mindestens eine Art von Programm.' : null
    default:
      return null
  }
}

/** Vom Chip hängen diese Werte ab, nicht vom Hersteller der Karte oder der Verpackung. */
const VOM_CHIP: Partial<Record<Kategorie, string[]>> = {
  cpu: ['sockel', 'ramTypen', 'tdpW', 'maxW', 'kerne', 'grafik'],
  grafikkarte: ['vramGb', 'verbrauchW'],
}

function alsProdukt({ kategorie, name, eckdaten }: VorhandenesTeil, katalog: Produkt[]): Produkt {
  const eingaben = (ECKDATEN[kategorie] ?? []).flatMap(({ feld, lies }) => {
    const text = eckdaten[feld]?.trim()
    return text ? [[feld, lies(text)] as const] : []
  })
  const gleicherChip = katalog.find((p) => p.kategorie === kategorie && 'chip' in p.daten && p.daten.chip === eckdaten.chip)
  const vomChip = Object.entries(gleicherChip?.daten ?? {}).filter(([feld]) => VOM_CHIP[kategorie]?.includes(feld))
  return leeresProdukt(kategorie, name.trim() || `${KATEGORIE_NAMEN[kategorie]} (vorhanden)`, Object.fromEntries([...vomChip, ...eingaben]))
}

/** Macht aus dem Entwurf geprüfte Antworten. `null`, solange noch etwas fehlt. */
export function alsAntworten(e: Entwurf, katalog: Produkt[] = []): Antworten | null {
  if (schritte(e).some((s) => pruefeSchritt(s, e))) return null
  return antwortenSchema.safeParse({
    budgetCent: leseEuro(e.budget),
    umfang: e.umfang,
    vorhanden: e.vorhanden.map((v) => alsProdukt(v, katalog)),
    zwecke: e.zwecke,
    gaming: e.zwecke.includes('gaming') ? e.gaming : null,
    office: e.zwecke.includes('office') ? e.office : null,
    vorlieben: e.vorlieben,
  }).data ?? null
}

/** Überträgt geänderte Antworten zurück in den Entwurf, z. B. nach einer übernommenen Streichung. */
export function mitAntworten(e: Entwurf, a: Antworten): Entwurf {
  return {
    ...e,
    budget: leseEuro(e.budget) === a.budgetCent ? e.budget : (a.budgetCent / 100).toLocaleString('de-DE', { minimumFractionDigits: a.budgetCent % 100 ? 2 : 0 }),
    umfang: a.umfang,
    zwecke: a.zwecke,
    gaming: a.gaming ?? e.gaming,
    office: a.office ?? e.office,
    vorlieben: a.vorlieben,
  }
}
