import type { Kategorie } from '../../src/logik/modell'
import type { Angebot } from '../../src/logik/vergleichspreis'
import { deute } from './deute.ts'
import type { Eintrag } from './liste.ts'

/** Ein Preis unter diesem Anteil des mittleren in seiner Gruppe ist ein Fehler im Shop oder ein falsch einsortiertes Teil. */
const ZU_BILLIG = 0.4
/** Darunter sagt die Mitte nichts aus. */
const MINDESTENS = 4

/** Behält je Merkmalsgruppe nur das günstigste Neuteil. Mehr braucht der Planer nicht, und die Datei bleibt klein. */
export function guenstigste(kategorie: Kategorie, eintraege: Eintrag[]): Angebot[] {
  const gedeutet = eintraege.filter((e) => !e.gebraucht).flatMap((e) => {
    const merkmale = deute(kategorie, e)
    return merkmale ? [{ e, merkmale }] : []
  })
  return [...Map.groupBy(gedeutet, ({ merkmale }) => JSON.stringify(merkmale)).entries()].toSorted(([a], [b]) => (a < b ? -1 : 1)).map(([, gruppe]) => {
    const nachPreis = gruppe.toSorted((a, b) => a.e.cent - b.e.cent)
    const mitte = nachPreis[Math.floor(nachPreis.length / 2)]!.e.cent
    const glaubhaft = nachPreis.length < MINDESTENS ? nachPreis : nachPreis.filter(({ e }) => e.cent >= mitte * ZU_BILLIG)
    const { e, merkmale } = glaubhaft.find((x) => x.e.sofort) ?? glaubhaft[0]!
    return { nr: e.nr, name: `${e.hersteller} ${e.name}`, cent: e.cent, merkmale }
  })
}
