import { readFileSync } from 'node:fs'
import type { Kategorie } from '../../src/logik/modell'
import type { Markt } from '../../src/logik/vergleichspreis'
import { ABTEILUNGEN } from './deute.ts'
import { genaueTreffer, type Suchteil } from './genau.ts'
import type { Eintrag } from './liste.ts'
import { guenstigste } from './waehle.ts'

export type Abteilung = { kategorie: Kategorie; eintraege: Eintrag[] } | { kategorie: Kategorie; fehler: string }

/** Kommt viel weniger als beim letzten Mal, hat der Shop seine Seiten umgebaut. Dann gilt das Alte weiter. */
const MINDEST_ANTEIL = 0.5

function suchteile(kategorie: Kategorie): Suchteil[] {
  const { felder, teile } = JSON.parse(readFileSync(new URL(`../../daten/opendb/${kategorie}.json`, import.meta.url), 'utf8')) as { felder: string[]; teile: unknown[][] }
  return teile.map(([id, hersteller, modell, farbe = null, , ...werte]) =>
    ({ id, hersteller, modell, farbe, daten: Object.fromEntries(felder.map((f, i) => [f, werte[i] ?? null])) }) as Suchteil)
}

/** Macht aus den gelesenen Seiten die neue Datei. Wo etwas nicht geklappt hat, bleibt der alte Stand mit seinem Datum. */
export function fasseZusammen(abteilungen: Abteilung[], alt: Markt, heute: string): { markt: Markt; zeilen: string[]; kaputt: Kategorie[] } {
  const markt: Markt = {}
  const zeilen: string[] = []
  const kaputt: Kategorie[] = []
  for (const { kategorie, arten } of ABTEILUNGEN) {
    const a = abteilungen.find((x) => x.kategorie === kategorie)
    const vorher = alt[kategorie]
    const behalte = (grund: string) => {
      kaputt.push(kategorie)
      if (vorher) markt[kategorie] = vorher
      zeilen.push(`FEHLER ${kategorie}: ${grund}${vorher ? `. Es gilt weiter der Stand vom ${vorher.datum}` : ''}`)
    }
    if (!a || 'fehler' in a) {
      behalte(a ? a.fehler : 'nicht mehr abgerufen')
      continue
    }
    const eintraege = a.eintraege.filter((e) => arten.test(e.art))
    const liste = guenstigste(kategorie, eintraege)
    const genau = Object.fromEntries([...genaueTreffer(kategorie, suchteile(kategorie), eintraege.filter((e) => !e.gebraucht))].toSorted(([x], [y]) => (x < y ? -1 : 1)).map(([id, e]) => [id, { nr: e.nr, cent: e.cent }]))
    const [neu, davor] = [liste.length + Object.keys(genau).length, vorher ? vorher.liste.length + Object.keys(vorher.genau).length : 0]
    if (neu < davor * MINDEST_ANTEIL || neu === 0) {
      behalte(`nur ${neu} statt ${davor} brauchbare Angebote`)
      continue
    }
    markt[kategorie] = { datum: heute, liste, genau }
    zeilen.push(`${kategorie}: ${eintraege.length} Angebote gelesen, ${liste.length} zum Vergleichen, ${Object.keys(genau).length} genaue Treffer`)
  }
  return { markt, zeilen, kaputt }
}

/** Eine Zeile je Angebot, damit man in Git sieht, was sich geändert hat. */
export function alsDatei(markt: Markt): string {
  const arten = Object.entries(markt).map(([kategorie, { datum, liste, genau }]) => {
    const treffer = Object.entries(genau).map(([id, g]) => `${JSON.stringify(id)}:${JSON.stringify(g)}`)
    return `${JSON.stringify(kategorie)}:{"datum":"${datum}","liste":[\n${liste.map((a) => JSON.stringify(a)).join(',\n')}\n],"genau":{\n${treffer.join(',\n')}\n}}`
  })
  return `{\n${arten.join(',\n')}\n}\n`
}
