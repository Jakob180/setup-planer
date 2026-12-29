import { katalog } from './katalog'
import { entpacke, ohneKatalog, type Datenbankdatei } from './logik/datenbank'
import type { Kategorie, Produkt } from './logik/modell'

const adressen = import.meta.glob<string>('../daten/opendb/*.json', { query: '?url', import: 'default', eager: true })
const geladen = new Map<Kategorie, Promise<Produkt[]>>()

/** Lädt die große Teileliste einer Kategorie, aber erst, wenn jemand dort sucht, und dann nur einmal. */
export function ladeTeile(kategorie: Kategorie): Promise<Produkt[]> {
  const schonDa = geladen.get(kategorie)
  if (schonDa) return schonDa
  const laden = hole(kategorie)
  geladen.set(kategorie, laden)
  // Nach einem Fehler darf man es noch einmal versuchen.
  laden.catch(() => geladen.delete(kategorie))
  return laden
}

async function hole(kategorie: Kategorie): Promise<Produkt[]> {
  const antwort = await fetch(adressen[`../daten/opendb/${kategorie}.json`]!)
  if (!antwort.ok) throw new Error(`Teileliste ${kategorie}: ${antwort.status}`)
  return ohneKatalog(entpacke(kategorie, await antwort.json() as Datenbankdatei), katalog)
}
