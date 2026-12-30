import { z } from 'zod'
import { trenne } from '../bauen'
import { mitChips } from '../eigen'
import type { Welt } from '../empfehlung'
import { freieId, setupSchema } from '../modell'
import { aendereSetup, legeAn, unberuehrt, type Sammlung } from '.'

const sicherungSchema = z.strictObject({
  art: z.literal('setup-planer-sicherung'),
  version: z.literal(1),
  erstellt: z.iso.date(),
  aktiv: z.string(),
  plaene: z.array(setupSchema).min(1),
  bestand: setupSchema,
})
export type Sicherung = z.infer<typeof sicherungSchema>

/** Alles in einer Datei, auch Kaufdaten und Notizen. Zum Weitergeben ist der Link da. */
export const machSicherung = ({ aktiv, plaene, bestand }: Sammlung, heute: string): string =>
  JSON.stringify({ art: 'setup-planer-sicherung', version: 1, erstellt: heute, aktiv, plaene, bestand } satisfies Sicherung, null, 1)

/** `null`, wenn die Datei keine Sicherung ist oder etwas darin nicht stimmt */
export function liesSicherung(text: string): Sicherung | null {
  try {
    const datei = sicherungSchema.safeParse(JSON.parse(text)).data
    return datei ? { ...datei, plaene: datei.plaene.map(mitChips), bestand: mitChips(datei.bestand) } : null
  } catch {
    return null
  }
}

/** Macht aus geladenen Setups einen brauchbaren Stand: Kennungen eindeutig, der offene Plan vorhanden. */
export function ersetzeDurch({ aktiv, plaene, bestand }: Sammlung): Sammlung {
  const vergeben = new Set<string>()
  const eindeutig = plaene.map((p) => {
    const id = /^plan(-\d+)?$/.test(p.id) && !vergeben.has(p.id) ? p.id : freieId('plan', [...vergeben, ...plaene.map((x) => x.id)])
    vergeben.add(id)
    return p.id === id ? p : { ...p, id }
  })
  return { plaene: eindeutig, aktiv: vergeben.has(aktiv) ? aktiv : eindeutig[0]!.id, bestand: bestand.id === 'bestand' ? bestand : { ...bestand, id: 'bestand' } }
}

/** Fügt die Pläne hinzu. Das jetzige Setup kommt nur mit, wenn hier noch keines eingetragen ist. */
export function nimmDazu(s: Sammlung, { plaene, bestand }: Sicherung, welt: Welt): Sammlung {
  const mitBestand = s.bestand.positionen.length === 0
  const basis = mitBestand ? aendereSetup(s, s.bestand.id, { ...bestand, id: s.bestand.id }, welt) : s
  const neu = plaene.filter((p) => !unberuehrt(p)).reduce((x, p) => legeAn(x, mitBestand ? p : trenne(p)), basis)
  return neu.plaene.some((p) => p.id === s.aktiv) ? { ...neu, aktiv: s.aktiv } : neu
}
