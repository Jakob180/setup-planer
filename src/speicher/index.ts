import { z } from 'zod'
import { mitChips } from '../logik/eigen'
import { setupSchema, type Setup } from '../logik/modell'
import { ersetzeDurch, leereSammlung, type Sammlung } from '../logik/setups'

/** Der Teil von localStorage, den wir brauchen. So lässt sich der Speicher ohne Browser testen. */
export type Ablage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** `setup` war der eine Plan aus der Zeit vor `setups`. */
export type Schluessel = 'setup' | 'setups' | 'offen' | 'bestand' | 'entwurf' | 'thema'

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

/** Lädt alle Setups. Was kaputt ist, fehlt danach, der Rest bleibt benutzbar. */
export function ladeSammlung(ablage = browserAblage()): Sammlung {
  const gespeichert = lade('setups', z.array(z.unknown()), ablage)
  const frueher = gespeichert ? null : lade('setup', setupSchema, ablage)
  const plaene = frueher ? [frueher] : (gespeichert ?? []).map((p) => setupSchema.safeParse(p).data).filter((p): p is Setup => p !== undefined)
  const leer = leereSammlung()
  const sammlung = ersetzeDurch({
    plaene: plaene.length > 0 ? plaene.map(mitChips) : leer.plaene,
    aktiv: lade('offen', z.string(), ablage) ?? leer.aktiv,
    bestand: mitChips(lade('bestand', setupSchema, ablage) ?? leer.bestand),
  })
  if (frueher && sichereSammlung(sammlung, ablage)) sichere('setup', null, ablage)
  return sammlung
}

/** Gibt zurück, ob wirklich alles gespeichert ist. */
export const sichereSammlung = ({ plaene, aktiv, bestand }: Sammlung, ablage = browserAblage()): boolean =>
  [sichere('setups', plaene, ablage), sichere('offen', aktiv, ablage), sichere('bestand', bestand, ablage)].every(Boolean)

/** Meldet, wenn ein anderer Tab Setups geändert hat. Welcher Plan dort offen ist, geht diesen Tab nichts an. */
export function beiFremderAenderung(melde: () => void): () => void {
  const hoere = (e: StorageEvent) => {
    if (e.newValue !== null && (e.key === name('setups') || e.key === name('bestand'))) melde()
  }
  window.addEventListener('storage', hoere)
  return () => window.removeEventListener('storage', hoere)
}
