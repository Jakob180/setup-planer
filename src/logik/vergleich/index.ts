import { kurzdaten } from '../auswahl'
import { bewerte, produktVon, type Bewertung, type Welt } from '../empfehlung'
import { KATEGORIEN, KATEGORIE_NAMEN, euro, type Gaming, type Kategorie, type Setup } from '../modell'

export type Wert = {
  zeilen: { text: string; zusatz?: string }[]
  /** Eindeutig besser als alle anderen. Bei Gleichstand oder Überschneidung gewinnt niemand. */
  bester: boolean
}
export type Zeile = {
  /** `preis`, `pruefung`, `fps-<spiel>` oder eine Kategorie */
  id: string
  name: string
  /** Ein Wert je Setup, in deren Reihenfolge */
  werte: Wert[]
  gleich: boolean
}

type Paar = { setup: Setup; bewertung: Bewertung }

/** Wie viele Setups nebeneinander noch lesbar sind */
export const HOECHSTENS = 4

/** Stellt Setups Zeile für Zeile gegenüber. Die FPS gelten für alle mit denselben Einstellungen, sonst wären sie nicht vergleichbar. */
export function vergleiche(setups: Setup[], gaming: Gaming | null, welt: Welt): Zeile[] {
  const paare = setups.map((setup): Paar => ({ setup, bewertung: bewerte({ ...setup, gaming }, welt) }))
  return [
    preise(paare),
    zeile('pruefung', 'Passt alles zusammen?', paare.map(({ bewertung }) => ({ zeilen: [{ text: urteil(bewertung) }], bester: false }))),
    ...(gaming?.spiele ?? []).flatMap((spiel) => fps(paare, spiel, welt)),
    ...KATEGORIEN.flatMap((k) => teile(setups, k, welt)),
  ]
}

const zeile = (id: string, name: string, werte: Wert[]): Zeile => ({
  id, name, werte, gleich: werte.every((w) => JSON.stringify(w.zeilen) === JSON.stringify(werte[0]!.zeilen)),
})

function preise(paare: Paar[]): Zeile {
  // Vorhandenes kostet nichts. Ein Setup, das ganz daraus besteht, wäre immer das billigste, das hilft niemandem.
  const zahlt = ({ setup }: Paar) => setup.positionen.some((p) => p.status !== 'habe')
  return zeile('preis', 'Gesamtpreis', paare.map((paar) => {
    const { preisCent, restCent, ohnePreis } = paar.bewertung
    if (paar.setup.positionen.length === 0) return { zeilen: [{ text: 'Noch leer' }], bester: false }
    if (!zahlt(paar)) return { zeilen: [{ text: 'Schon da' }], bester: false }
    const zusatz = [
      ohnePreis.length > 0 && `ohne ${ohnePreis.join(', ')}, dazu fehlt der Preis`,
      restCent !== null && restCent < 0 && `${euro(-restCent)} über dem Budget`,
    ].filter(Boolean).join('. ')
    const andere = paare.filter((x) => x !== paar && zahlt(x))
    return {
      zeilen: [{ text: euro(preisCent), ...(zusatz && { zusatz }) }],
      bester: andere.length > 0 && ohnePreis.length === 0 && andere.every((x) => x.bewertung.preisCent > preisCent),
    }
  }))
}

function urteil({ pruefungen }: Bewertung): string {
  const anzahl = (e: 'fehler' | 'warnung' | 'nicht-pruefbar') => pruefungen.filter((p) => p.ergebnis === e).length
  const [fehler, warnungen, offen] = [anzahl('fehler'), anzahl('warnung'), anzahl('nicht-pruefbar')]
  if (pruefungen.length === 0) return 'Nichts zu prüfen'
  const teile = [
    fehler > 0 && `${fehler} Fehler`,
    warnungen > 0 && (warnungen === 1 ? '1 Warnung' : `${warnungen} Warnungen`),
    offen > 0 && `${offen} nicht prüfbar`,
  ].filter(Boolean)
  return teile.length > 0 ? teile.join(', ') : 'Ja'
}

function fps(paare: Paar[], spiel: Gaming['spiele'][number], welt: Welt): Zeile[] {
  const schaetzungen = paare.map(({ bewertung }) => {
    const s = bewertung.fps.find((f) => f.spiel === spiel)?.schaetzung
    return s && s.art !== 'keine' ? s : null
  })
  if (schaetzungen.every((s) => s === null)) return []
  const name = welt.fps.spiele.find((s) => s.id === spiel)?.name ?? spiel
  return [zeile(`fps-${spiel}`, name, schaetzungen.map((s, i) => ({
    zeilen: [{ text: s ? `${s.von} bis ${s.bis} FPS` : 'Keine Schätzung' }],
    bester: s !== null && schaetzungen.some((x, j) => x && j !== i) && schaetzungen.every((x, j) => j === i || !x || x.bis < s.von),
  })))]
}

function teile(setups: Setup[], kategorie: Kategorie, welt: Welt): Zeile[] {
  const hier = setups.map((s) => s.positionen.filter((p) => p.kategorie === kategorie))
  if (hier.every((liste) => liste.length === 0)) return []
  return [zeile(kategorie, KATEGORIE_NAMEN[kategorie], hier.map((liste) => ({
    bester: false,
    zeilen: liste.length === 0 ? [{ text: 'Nicht dabei' }] : liste.map((position) => {
      const p = produktVon(position, welt)
      if (!p) return { text: 'Nicht mehr im Katalog' }
      const zusatz = kurzdaten(p)
      return { text: `${position.menge > 1 ? `${position.menge} × ` : ''}${`${p.hersteller} ${p.modell}`.trim()}`, ...(zusatz && { zusatz }) }
    }),
  })))]
}
