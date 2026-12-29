import type { Setup } from '../modell'
import { HUELLE, HUELLE_REGELN, KERN, KERN_REGELN, auffaellig, kernPasst, kombinationen, leistung, passendeHuellen, passt, preisDer, wunschPunkte, type Plan } from './suche'
import { alsSetup, planVon } from './setup'
import type { Belegung, Schritt, Welt } from './typen'

/** Neben jedem einzelnen Teil darf auch wechseln, was zusammengehört: Sockel und RAM-Typ oder Laptop und Tasche. */
const PAKETE = [KERN.filter((id) => id !== 'grafikkarte' && id !== 'laptop'), ['laptop', 'tasche']]
/** Kleinere Unterschiede merkt niemand, dafür lohnt kein Tausch. */
const MINDESTGEWINN = 0.5
const SPIELRAUM = { spielraum: true }

type Variante = { belegung: Belegung; preis: number; leistung: number; wunsch: number }

/** Alle möglichen Tausche. Keiner davon bringt eine Warnung, die vorher nicht da war, auch nicht bei festgelegten Teilen. */
function* varianten(plan: Plan, jetzt: Belegung): Generator<Belegung> {
  const bekannt = new Set(auffaellig(plan, jetzt))
  const nichtsNeues = (b: Belegung, regeln: typeof KERN_REGELN) => auffaellig(plan, b, regeln).every((r) => bekannt.has(r))
  const optionen = (id: string) => plan.erlaubt[id] ?? []
  const freieHuelle = HUELLE.filter((id) => id in jetzt)
  const pakete = PAKETE.map((ids) => ids.filter((id) => id in jetzt)).filter((ids) => ids.length > 1)
  for (const gruppe of [...Object.keys(jetzt).map((id) => [id]), ...pakete]) {
    for (const tausch of kombinationen(gruppe, optionen)) {
      if (gruppe.every((id) => tausch[id]?.id === jetzt[id]?.id)) continue
      const neu = { ...jetzt, ...tausch }
      if (!kernPasst(plan, neu) || !nichtsNeues(neu, KERN_REGELN)) continue
      if (passt(plan, neu) && nichtsNeues(neu, HUELLE_REGELN)) {
        yield neu
        continue
      }
      // Kühler, Gehäuse oder Netzteil passen nicht mehr: die billigste passende Hülle dazu nehmen.
      const bleibt = freieHuelle.filter((id) => gruppe.includes(id))
      const billigste = passendeHuellen(plan, neu).find((h) => bleibt.every((id) => h[id]?.id === neu[id]?.id) && nichtsNeues({ ...neu, ...h }, HUELLE_REGELN))
      if (billigste) yield { ...neu, ...billigste }
    }
  }
}

function schritt(setup: Setup, welt: Welt, note: (neu: Variante, alt: Variante) => number | null): Schritt | null {
  if (!setup.antworten) return null
  const { plan, belegung: jetzt } = planVon(setup, setup.antworten, welt)
  const bewerte = (belegung: Belegung): Variante => ({
    belegung, preis: preisDer(plan, belegung), leistung: leistung(plan, belegung, SPIELRAUM), wunsch: wunschPunkte(plan, belegung),
  })
  const alt = bewerte(jetzt)

  let sieger: { variante: Variante; note: number } | null = null
  for (const belegung of varianten(plan, jetzt)) {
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
