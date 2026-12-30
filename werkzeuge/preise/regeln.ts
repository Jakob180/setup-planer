import type { Tagespreis } from '../../src/logik/preise'
import type { Gelesen } from './lies.ts'

/** Ab diesem Faktor nach oben oder unten glauben wir einem Preis erst beim zweiten Mal. */
const SPRUNG = 1.4
const GLEICH = 1.1

const abstand = (a: number, b: number) => Math.max(a / b, b / a)

/** Rechnet aus dem gespeicherten Preis und dem, was heute im Shop steht, den neuen Eintrag aus. */
export function naechsterPreis(alt: Tagespreis, gelesen: Gelesen | null, heute: string): Tagespreis {
  const bisher = { cent: alt.cent, datum: alt.datum }
  if (!gelesen) return { ...bisher, lieferbar: false }
  const { cent, lieferbar } = gelesen
  if (abstand(cent, alt.cent) < SPRUNG) return { cent, datum: heute, lieferbar }

  const schonGesehen = alt.auffaellig && abstand(cent, alt.auffaellig.cent) < GLEICH ? alt.auffaellig : null
  if (schonGesehen && schonGesehen.datum < heute) return { cent, datum: heute, lieferbar }
  return { ...bisher, lieferbar, auffaellig: schonGesehen ?? { cent, datum: heute } }
}
