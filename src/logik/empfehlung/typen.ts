import type { FpsTabellen, KeineSchaetzung, Schaetzung } from '../fps'
import type { Pruefung } from '../kompatibilitaet'
import type { Antworten, Kategorie, Produkt, Setup, Spiel } from '../modell'

/** Alles, was die Logik über Produkte und Messwerte wissen darf */
export type Welt = { katalog: Produkt[]; fps: FpsTabellen }

/** Welches Produkt auf welchem Platz sitzt. `null` = bewusst leer, z. B. kein eigener Kühler. */
export type Belegung = Record<string, Produkt | null>

export type Streichung = {
  text: string
  ersparnisCent: number
  /** Reicht diese Streichung allein? */
  reicht: boolean
  /** Die Antworten nach der Streichung, damit man sie direkt übernehmen kann */
  antworten: Antworten
}

export type Empfehlung =
  | { art: 'ok'; setup: Setup }
  | { art: 'zu-teuer'; fehltCent: number; guenstigstes: Setup; streichungen: Streichung[] }
  | { art: 'unmoeglich'; erklaerung: string }

export type Aenderung = { platz: string; kategorie: Kategorie; von: Produkt | null; zu: Produkt | null }
export type Schritt = { setup: Setup; aenderungen: Aenderung[] }

export type SpielErgebnis = {
  spiel: Spiel
  schaetzung: Schaetzung | KeineSchaetzung
  /** erreicht: der ganze Bereich liegt über dem Ziel. moeglich: das Ziel liegt im Bereich. */
  ziel: 'erreicht' | 'moeglich' | 'verfehlt' | null
}
export type Wunsch = { text: string; erfuellt: boolean }

export type Bewertung = {
  preisCent: number
  /** `null`, solange kein Budget feststeht */
  restCent: number | null
  /** Teile ohne bekannten Preis. Sie fehlen in der Summe. */
  ohnePreis: string[]
  pruefungen: Pruefung[]
  fps: SpielErgebnis[]
  wuensche: Wunsch[]
  /** Interner Vergleichswert, siehe docs/regeln.md */
  nutzen: number
}
