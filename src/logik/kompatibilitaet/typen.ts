import type { DatenVon, Kategorie, Produkt } from '../modell'

export type Teil = { produkt: Produkt; menge: number }

export type Regel =
  | 'sockel' | 'ram-typ' | 'ram-plaetze' | 'mainboard-format' | 'kartenlaenge' | 'kuehlerhoehe'
  | 'kuehlung' | 'netzteil' | 'netzteil-platz' | 'm2' | 'monitoranschluss' | 'bildausgabe'
  | 'festplatten' | 'taschen-groesse' | 'laptop-monitor' | 'tischbreite' | 'monitorarm'

export type Ergebnis = 'ok' | 'warnung' | 'fehler' | 'nicht-pruefbar'

export type Pruefung = {
  regel: Regel
  ergebnis: Ergebnis
  /** Ein Satz, den auch Einsteiger verstehen */
  erklaerung: string
  betrifft: Kategorie[]
}

/** `null` heißt: Die Regel gilt für diese Teile nicht, z. B. weil keine Grafikkarte dabei ist. */
export type Urteil = [Ergebnis, string] | null

export type Auswahl = {
  /** Technische Daten des ersten Teils dieser Kategorie */
  eins<K extends Kategorie>(kategorie: K): DatenVon<K> | undefined
  /** Alle Teile dieser Kategorie, jedes so oft wie seine Menge */
  alle<K extends Kategorie>(kategorie: K): DatenVon<K>[]
}

export function auswahl(teile: Teil[]): Auswahl {
  const alle = <K extends Kategorie>(kategorie: K) =>
    teile.flatMap((t) =>
      t.produkt.kategorie === kategorie ? Array<DatenVon<K>>(t.menge).fill(t.produkt.daten as DatenVon<K>) : [],
    )
  return { alle, eins: (kategorie) => alle(kategorie)[0] }
}

export const unbekannt = (was: string): Urteil => [
  'nicht-pruefbar',
  `Nicht prüfbar: ${was} ist nicht bekannt.`,
]

/** Addiert und gibt `null` zurück, sobald ein Wert unbekannt ist. */
export function summe(werte: (number | null)[]): number | null {
  return werte.reduce<number | null>((s, w) => (s === null || w === null ? null : s + w), 0)
}
