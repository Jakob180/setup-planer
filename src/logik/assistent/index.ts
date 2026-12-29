import { z } from 'zod'
import {
  UMFANG, ZWECKE, antwortenSchema, gamingSchema, leseEuro, officeSchema, programmierenSchema, schuleSchema, serverSchema, streamingSchema, videoSchema,
  vorliebenSchema, type Antworten, type Produkt, type Zweck,
} from '../modell'

/** Vorauswahl je Zweck. Listen dürfen im Entwurf leer sein, in den Antworten nicht. */
const START = {
  schule: { faecher: ['texte' as const], unterwegs: true },
  programmieren: { arten: ['web' as const], monitore: 1, stundenProTag: 4 },
  video: { arten: ['foto' as const] },
  streaming: { kamera: true },
  server: { dienste: ['dateien' as const, 'backup' as const], speicherTb: 4 as const, ausfallsicher: true, geraet: 'nas' as const },
}

/** Was im Assistenten gerade ausgefüllt ist. Darf unvollständig sein, anders als `Antworten`. */
export const entwurfSchema = z.strictObject({
  budget: z.string(),
  umfang: z.array(z.enum(UMFANG)),
  /** Teile aus dem jetzigen Setup, die weiterverwendet werden, als Positions-Ids */
  vorhanden: z.array(z.string()),
  /** Teile, die im Plan selbst gewählt wurden, beim Neuplanen stehen lassen */
  behalten: z.boolean(),
  /** Ein neues Setup anlegen, statt das offene neu zu planen. Kam später dazu und fehlt in älteren Entwürfen. */
  neu: z.boolean().default(false),
  zwecke: z.array(z.enum(ZWECKE)),
  gaming: z.strictObject({ ...gamingSchema.shape, spiele: z.array(gamingSchema.shape.spiele.element) }),
  office: z.strictObject({ ...officeSchema.shape, programme: z.array(officeSchema.shape.programme.element) }),
  schule: z.strictObject({ ...schuleSchema.shape, faecher: z.array(schuleSchema.shape.faecher.element) }).default(START.schule),
  programmieren: z.strictObject({ ...programmierenSchema.shape, arten: z.array(programmierenSchema.shape.arten.element) }).default(START.programmieren),
  video: z.strictObject({ arten: z.array(videoSchema.shape.arten.element) }).default(START.video),
  streaming: streamingSchema.default(START.streaming),
  server: z.strictObject({ ...serverSchema.shape, dienste: z.array(serverSchema.shape.dienste.element) }).default(START.server),
  vorlieben: vorliebenSchema,
})
export type Entwurf = z.infer<typeof entwurfSchema>

export const leererEntwurf: Entwurf = {
  budget: '',
  umfang: ['pc', 'monitor', 'tastatur', 'maus', 'betriebssystem'],
  vorhanden: [],
  behalten: true,
  neu: false,
  zwecke: [],
  gaming: { spiele: [], aufloesung: 'fhd', zielFps: 144, grafik: 'mittel' },
  office: { programme: ['browser', 'office'], monitore: 1, stundenProTag: 4 },
  ...START,
  vorlieben: { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true, geraet: 'pc' },
}

export type SchrittName = 'budget' | 'vorhanden' | 'zweck' | Zweck | 'vorlieben'

/** Nur die Schritte, die zu den bisherigen Antworten passen */
export function schritte(e: Entwurf): SchrittName[] {
  return ['budget', 'vorhanden', 'zweck', ...ZWECKE.filter((z) => e.zwecke.includes(z)), 'vorlieben']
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
    case 'schule':
      return e.schule.faecher.length === 0 ? 'Wähle mindestens eine Aufgabe.' : null
    case 'programmieren':
      return e.programmieren.arten.length === 0 ? 'Wähle mindestens eine Richtung.' : null
    case 'video':
      return e.video.arten.length === 0 ? 'Wähle mindestens eine Aufgabe.' : null
    case 'server':
      return e.server.dienste.length === 0 ? 'Wähle mindestens einen Dienst.' : null
    default:
      return null
  }
}

/* ---------- PC oder Laptop ---------- */

const nurServer = (e: Entwurf) => e.zwecke.every((z) => z === 'server')

/** Ein NAS arbeitet für sich allein. PC, Monitor und was sonst zu einem Rechner gehört, wird dann nicht geplant. */
export const nurNas = (e: Entwurf) => e.zwecke.length > 0 && nurServer(e) && e.server.geraet === 'nas'

/** Ein Server ist nie ein Laptop, und ohne Rechner im Budget ist die Frage überflüssig. */
export const fragtNachGeraet = (e: Entwurf) => e.umfang.includes('pc') && !nurServer(e)

/** Entsteht ein selbst gebauter PC? Nur dann geht es um WLAN, Lautstärke und Gehäusegröße. */
export const plantPc = (e: Entwurf) => e.umfang.includes('pc') && (nurServer(e) ? e.server.geraet === 'pc' : e.vorlieben.geraet === 'pc')
const OHNE_PC = { wlan: true, leise: false, klein: false }

const mitGeraet = (e: Entwurf, unterwegs: boolean) => ({ vorlieben: { ...e.vorlieben, geraet: unterwegs ? 'laptop' as const : 'pc' as const } })

/** Wer täglich mit dem Rechner in die Schule fährt, bekommt den Laptop vorausgewählt. Ändern lässt es sich bei den Vorlieben. */
export function waehleZwecke(e: Entwurf, zwecke: Zweck[]): Partial<Entwurf> {
  const [vorher, nachher] = [e.zwecke.includes('schule'), zwecke.includes('schule')]
  return { zwecke, ...(e.schule.unterwegs && vorher !== nachher && mitGeraet(e, nachher)) }
}
export const setzeUnterwegs = (e: Entwurf, unterwegs: boolean): Partial<Entwurf> => ({ schule: { ...e.schule, unterwegs }, ...mitGeraet(e, unterwegs) })

/** Macht aus dem Entwurf geprüfte Antworten. `null`, solange noch etwas fehlt. */
export function alsAntworten(e: Entwurf, vorhanden: Produkt[] = []): Antworten | null {
  if (schritte(e).some((s) => pruefeSchritt(s, e))) return null
  // Monitore und Stunden stehen nur einmal im Assistenten. Fällt Office später weg, gelten sie fürs Programmieren weiter.
  const { monitore, stundenProTag } = e.zwecke.includes('office') ? e.office : e.programmieren
  const genau = { ...e, programmieren: { ...e.programmieren, monitore, stundenProTag } }
  return antwortenSchema.safeParse({
    budgetCent: leseEuro(e.budget),
    umfang: e.umfang,
    vorhanden,
    zwecke: e.zwecke,
    ...Object.fromEntries(ZWECKE.map((z) => [z, e.zwecke.includes(z) ? genau[z] : null])),
    vorlieben: { ...e.vorlieben, geraet: nurServer(e) ? 'pc' : e.vorlieben.geraet, ...(!plantPc(e) && OHNE_PC) },
  }).data ?? null
}

/** Überträgt geänderte Antworten zurück in den Entwurf, z. B. nach einer übernommenen Streichung. */
export function mitAntworten(e: Entwurf, a: Antworten): Entwurf {
  return {
    ...e,
    budget: leseEuro(e.budget) === a.budgetCent ? e.budget : (a.budgetCent / 100).toLocaleString('de-DE', { minimumFractionDigits: a.budgetCent % 100 ? 2 : 0 }),
    umfang: a.umfang,
    zwecke: a.zwecke,
    ...(Object.fromEntries(ZWECKE.map((z) => [z, a[z] ?? e[z]])) as Pick<Entwurf, Zweck>),
    // Was beim Laptop nicht gefragt wird, bleibt für später gemerkt.
    vorlieben: plantPc(e) ? a.vorlieben : { ...e.vorlieben, rgb: a.vorlieben.rgb, farbe: a.vorlieben.farbe },
  }
}
