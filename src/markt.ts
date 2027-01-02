import { useEffect, useState } from 'react'
import { marktSchema, type Markt } from './logik/vergleichspreis'
import adresse from '../daten/markt.json?url'

let geladen: Promise<Markt> | null = null

/** Lädt die Neupreise erst, wenn sie jemand sehen will, und dann nur einmal. */
function ladeMarkt(): Promise<Markt> {
  if (geladen) return geladen
  const laden = fetch(adresse).then(async (antwort) => {
    if (!antwort.ok) throw new Error(`Neupreise: ${antwort.status}`)
    return marktSchema.parse(await antwort.json())
  })
  geladen = laden
  // Nach einem Fehler darf man es noch einmal versuchen.
  laden.catch(() => { geladen = null })
  return laden
}

export function useMarkt(): Markt | 'laedt' | 'fehler' {
  const [stand, setzeStand] = useState<Markt | 'laedt' | 'fehler'>('laedt')
  useEffect(() => {
    let da = true
    ladeMarkt().then((m) => da && setzeStand(m), () => da && setzeStand('fehler'))
    return () => { da = false }
  }, [])
  return stand
}
