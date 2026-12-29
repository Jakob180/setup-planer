import { KATEGORIE_NAMEN, type Antworten, type Position, type UmfangTeil } from '../modell'
import { alsHabe, produktVon, vorhandeneAus } from './feste'
import { bestes, festpreis, machePlan, preisDer, type Plan } from './suche'
import { alsSetup } from './setup'
import type { Empfehlung, Streichung, Welt } from './typen'

export { bewerte, frischeBegruendungen, geordnet } from './setup'
export { festeAus, HABE_GRUND, produktVon, vorhandeneAus } from './feste'
export { guenstiger, staerker } from './schritte'
export type * from './typen'

/**
 * Sucht das Setup mit dem meisten Nutzen im Budget. Geld, das keinen spürbaren Nutzen mehr bringt,
 * bleibt übrig. Die Regeln stehen in docs/regeln.md.
 *
 * `feste` sind Teile, die nicht zur Wahl stehen: vorhandene und selbst gewählte. Der Rest entsteht um sie herum.
 */
export function empfehle(antworten: Antworten, welt: Welt, feste: Position[] = alsHabe(antworten.vorhanden)): Empfehlung {
  const a = { ...antworten, vorhanden: vorhandeneAus(feste, welt) }
  const plan = machePlan(a, welt, feste)
  const belegung = bestes(plan, a.budgetCent - festpreis(plan))
  if (belegung) return { art: 'ok', setup: alsSetup(plan, belegung, a) }

  const billigste = guenstigstes(plan)
  if (!billigste) return { art: 'unmoeglich', erklaerung: warumUnmoeglich(a, plan, welt) }
  const fehltCent = billigste.preis - a.budgetCent
  return {
    art: 'zu-teuer',
    fehltCent,
    guenstigstes: alsSetup(plan, billigste.belegung, a),
    streichungen: streichungen(a, welt, feste, billigste.preis, fehltCent),
  }
}

function guenstigstes(plan: Plan) {
  const belegung = bestes(plan, Infinity, true)
  return belegung && { belegung, preis: preisDer(plan, belegung) + festpreis(plan) }
}

const STREICHBAR: Partial<Record<UmfangTeil, string>> = {
  monitor: 'Monitor weglassen und vorerst einen vorhandenen Bildschirm oder Fernseher nutzen',
  tastatur: 'Tastatur weglassen',
  maus: 'Maus weglassen',
  headset: 'Headset weglassen',
  betriebssystem: 'Windows nicht neu kaufen, zum Beispiel weil du schon eine Lizenz hast oder Linux nimmst',
}

function streichungen(a: Antworten, welt: Welt, feste: Position[], preis: number, fehltCent: number): Streichung[] {
  const ideen: { text: string; antworten: Antworten }[] = []
  for (const [teil, text] of Object.entries(STREICHBAR)) {
    const umfang = a.umfang.filter((u) => u !== teil)
    if (umfang.length > 0 && umfang.length < a.umfang.length) ideen.push({ text, antworten: { ...a, umfang } })
  }
  if (a.zwecke.length > 1) ideen.push({ text: 'Auf Gaming verzichten und nur für Office planen', antworten: { ...a, zwecke: a.zwecke.filter((z) => z !== 'gaming') } })
  if (a.gaming && a.zwecke.includes('gaming') && a.gaming.aufloesung !== 'fhd') {
    ideen.push({ text: 'In Full HD statt in höherer Auflösung spielen', antworten: { ...a, gaming: { ...a.gaming, aufloesung: 'fhd' } } })
  }
  if (a.office && a.zwecke.includes('office') && a.office.monitore > 1) {
    ideen.push({ text: 'Mit nur einem Monitor beginnen', antworten: { ...a, office: { ...a.office, monitore: 1 } } })
  }
  if (a.vorlieben.wlan) ideen.push({ text: 'Den PC per Netzwerkkabel statt WLAN verbinden', antworten: { ...a, vorlieben: { ...a.vorlieben, wlan: false } } })

  return ideen
    .flatMap(({ text, antworten }) => {
      const neu = guenstigstes(machePlan(antworten, welt, feste))
      const ersparnisCent = neu ? preis - neu.preis : 0
      return ersparnisCent > 0 ? [{ text, antworten, ersparnisCent, reicht: ersparnisCent >= fehltCent }] : []
    })
    .toSorted((x, y) => y.ersparnisCent - x.ersparnisCent)
}

function warumUnmoeglich(a: Antworten, plan: Plan, welt: Welt): string {
  for (const teil of plan.feste) {
    const ohne = plan.feste.filter((p) => p !== teil)
    if (!guenstigstes(machePlan(a, welt, ohne))) continue
    const name = produktVon(teil, welt)?.modell ?? KATEGORIE_NAMEN[teil.kategorie]
    return `Zu deinem Teil „${name}“ gibt es im Katalog nichts Passendes. ${teil.status === 'habe'
      ? 'Nimm es aus der Liste der vorhandenen Teile, dann planen wir ein neues ein.'
      : 'Du hast es selbst gewählt. Tausch es oder gib es frei, dann suchen wir etwas, das zusammenpasst.'}`
  }
  const leer = plan.bedarf.plaetze.find((p) => (plan.erlaubt[p.id] ?? []).length === 0)
  return leer
    ? `Für „${KATEGORIE_NAMEN[leer.kategorie]}“ gibt es im Katalog gerade kein lieferbares Teil, das deine Anforderungen erfüllt.`
    : 'Mit diesen Anforderungen ergibt sich aus dem Katalog kein zusammenpassendes Setup. Ändere eine Vorliebe oder ein vorhandenes Teil.'
}
