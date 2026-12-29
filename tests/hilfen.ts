import { leeresProdukt, type DatenVon, type Kategorie } from '../src/logik/modell'
import type { Teil } from '../src/logik/kompatibilitaet'

/** Ein Teil für Tests: nur die genannten Werte sind bekannt. */
export function teil<K extends Kategorie>(kategorie: K, daten: Partial<DatenVon<K>> = {}, menge = 1): Teil {
  return { produkt: leeresProdukt(kategorie, `Test ${kategorie}`, daten), menge }
}
