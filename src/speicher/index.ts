import type { z } from 'zod'

/** Der Teil von localStorage, den wir brauchen. So lässt sich der Speicher ohne Browser testen. */
export type Ablage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export type Schluessel = 'setup' | 'bestand' | 'entwurf' | 'thema'

/** Die Versionsnummer steckt im Namen: Ändert sich das Format, bleibt Altes einfach liegen. */
const name = (s: Schluessel) => `setup-planer:v1:${s}`

/** Schon der Zugriff auf localStorage kann scheitern, z. B. wenn Cookies gesperrt sind. */
function browserAblage(): Ablage | null {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Liest und prüft einen Eintrag. Alles Kaputte oder Unbekannte ergibt `null`. */
export function lade<T>(schluessel: Schluessel, schema: z.ZodType<T>, ablage = browserAblage()): T | null {
  try {
    const text = ablage?.getItem(name(schluessel))
    return text ? (schema.safeParse(JSON.parse(text)).data ?? null) : null
  } catch {
    return null
  }
}

/** Sichert einen Wert, `null` löscht ihn. Gibt zurück, ob es geklappt hat. */
export function sichere(schluessel: Schluessel, wert: unknown, ablage = browserAblage()): boolean {
  try {
    if (!ablage) return false
    if (wert === null) ablage.removeItem(name(schluessel))
    else ablage.setItem(name(schluessel), JSON.stringify(wert))
    return true
  } catch {
    return false
  }
}
