import { useSyncExternalStore } from 'react'
import type { Kategorie, Setup } from '../logik/modell'

/**
 * Flüchtiges, das sich bei jeder Mausbewegung ändern kann. Es liegt außerhalb des Zustands, damit dabei nur
 * die Bühne und die betroffene Zeile neu gezeichnet werden und nicht die ganze Seite.
 */
function merker<T>(start: T) {
  let wert = start
  const alle = new Set<() => void>()
  return {
    hole: () => wert,
    setze(neu: T) {
      if (neu === wert) return
      wert = neu
      alle.forEach((sag) => sag())
    },
    hoere(sag: () => void) {
      alle.add(sag)
      return () => void alle.delete(sag)
    },
  }
}

/** Worauf gerade jemand in Liste oder Zeichnung zeigt: Id einer Position oder ein leerer Platz */
export const gezeigt = merker<string | null>(null)
export const useGezeigt = () => useSyncExternalStore(gezeigt.hoere, gezeigt.hole)
export const useIstGezeigt = (id: string) => useSyncExternalStore(gezeigt.hoere, () => gezeigt.hole() === id)

/** Kennung eines leeren Platzes, in der Liste auch `data-platz` */
export const leererPlatz = (kategorie: Kategorie) => `leer-${kategorie}`

/** Wie `zu` aussähe, wenn man jetzt klicken oder loslassen würde. `platz` ist das Teil, um das es dabei geht. */
export type Vorschau = { zu: Setup; setup: Setup; platz?: string }
export const vorschau = merker<Vorschau | null>(null)

/** Nach jeder echten Änderung ist es ein anderes Setup. Eine alte Vorschau verfällt damit von selbst. */
export const giltFuer = (v: Vorschau | null, setup: Setup): Setup | null => (v?.zu === setup ? v.setup : null)

export function useVorschau(setup: Setup): Vorschau | null {
  const v = useSyncExternalStore(vorschau.hoere, vorschau.hole)
  return giltFuer(v, setup) && v
}

/**
 * Nur die Maus schwebt über etwas. Ein Finger tippt, da käme die Vorschau erst mit dem Klick.
 * Gehört an `onPointerMove`: "enter" meldet der Browser auch, wenn sich die Seite unter einer ruhenden Maus verschiebt.
 */
export const mitMaus = (tu: () => void) => (e: { pointerType: string }) => { if (e.pointerType === 'mouse') tu() }
/** Dasselbe für Tastatur-Nutzer. Nach einem Klick ist der Fokus nicht sichtbar, da soll auch nichts hervorgehoben bleiben. */
export const mitTasten = (tu: () => void) => (e: { target: Element }) => { if (e.target.matches(':focus-visible')) tu() }
