import type { Setup } from '../modell'
import { HUELLE, kombinationen, leistung, machePlan, passt, preisDer, wunschPunkte, type Plan } from './suche'
import { alsSetup, belegungAus } from './setup'
import type { Belegung, Schritt, Welt } from './typen'

/** Was in einem Schritt gemeinsam getauscht werden darf */
const GRUPPEN = [
  ['grafikkarte'], ['cpu'], ['ram'], ['cpu', 'mainboard', 'ram'], ['mainboard'], ['kuehler'], ['gehaeuse'], ['netzteil'],
  ['ssd'], ['monitor'], ['monitor-neben'], ['tastatur'], ['maus'], ['headset'], ['betriebssystem'],
]
/** Kleinere Unterschiede merkt niemand, dafür lohnt kein Tausch. */
const MINDESTGEWINN = 0.5
const SPIELRAUM = { spielraum: true }

type Variante = { belegung: Belegung; preis: number; leistung: number; wunsch: number }

function* varianten(plan: Plan, jetzt: Belegung, fest: Set<string>): Generator<Belegung> {
  const optionen = (id: string) => plan.erlaubt[id] ?? []
  const freieHuelle = HUELLE.filter((id) => id in jetzt && !fest.has(id))
  for (const gruppe of GRUPPEN) {
    if (gruppe.some((id) => !(id in jetzt) || fest.has(id))) continue
    for (const tausch of kombinationen(gruppe, optionen)) {
      if (gruppe.every((id) => tausch[id]?.id === jetzt[id]?.id)) continue
      const neu = { ...jetzt, ...tausch }
      if (passt(plan, neu)) {
        yield neu
        continue
      }
      // Kühler, Gehäuse oder Netzteil passen nicht mehr: die billigste passende Hülle dazu nehmen.
      const nachziehen = freieHuelle.filter((id) => !gruppe.includes(id))
      const passende = [...kombinationen(nachziehen, optionen, neu)].filter((b) => passt(plan, b))
      const billigste = passende.toSorted((x, y) => preisDer(plan, x) - preisDer(plan, y))[0]
      if (billigste) yield billigste
    }
  }
}

function schritt(setup: Setup, welt: Welt, note: (neu: Variante, alt: Variante) => number | null): Schritt | null {
  if (!setup.antworten) return null
  const plan = machePlan(setup.antworten, welt)
  const jetzt = belegungAus(setup, plan)
  const fest = new Set(setup.positionen.filter((p) => p.fixiert).map((p) => p.id))
  const bewerte = (belegung: Belegung): Variante => ({
    belegung, preis: preisDer(plan, belegung), leistung: leistung(plan, belegung, SPIELRAUM), wunsch: wunschPunkte(plan, belegung),
  })
  const alt = bewerte(jetzt)

  let sieger: { variante: Variante; note: number } | null = null
  for (const belegung of varianten(plan, jetzt, fest)) {
    const variante = bewerte(belegung)
    const n = note(variante, alt)
    if (n !== null && (!sieger || n > sieger.note)) sieger = { variante, note: n }
  }
  if (!sieger) return null

  const neu = sieger.variante.belegung
  const aenderungen = plan.bedarf.plaetze
    .filter(({ id }) => jetzt[id]?.id !== neu[id]?.id)
    .map(({ id, kategorie }) => ({ platz: id, kategorie, von: jetzt[id] ?? null, zu: neu[id] ?? null }))
  return { setup: alsSetup(plan, neu, setup.antworten, setup), aenderungen }
}

/** Der Tausch, der pro gespartem Euro am wenigsten kostet. `null`, wenn es nicht günstiger geht. */
export const guenstiger = (setup: Setup, welt: Welt) =>
  schritt(setup, welt, (neu, alt) => {
    const gespart = alt.preis - neu.preis
    if (gespart <= 0) return null
    const verlust = alt.leistung + alt.wunsch - neu.leistung - neu.wunsch
    // Ohne Verlust zählt nur, wie viel es spart.
    return verlust <= 0 ? gespart : -verlust / gespart
  })

/** Der Tausch, der pro Euro Aufpreis am meisten bringt. Darf über das Budget gehen. */
export const staerker = (setup: Setup, welt: Welt) =>
  schritt(setup, welt, (neu, alt) => {
    const aufpreis = neu.preis - alt.preis
    const gewinn = neu.leistung - alt.leistung
    if (aufpreis <= 0 || gewinn < MINDESTGEWINN) return null
    return (gewinn + neu.wunsch - alt.wunsch) / aufpreis
  })
