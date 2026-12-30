import { arbeitsplatz } from '../bedarf'
import { KATEGORIE_NAMEN, type Antworten, type Position, type Setup, type UmfangTeil, type Zweck } from '../modell'
import { alsHabe, produktVon, vorhandeneAus } from './feste'
import { bestes, festpreis, machePlan, preisDer, type Plan } from './suche'
import { alsSetup, planVon } from './setup'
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

/**
 * Dasselbe Setup, neu zusammengestellt für ein anderes Budget. Festgelegtes und Gekauftes bleibt stehen, Entferntes
 * kommt nicht zurück. Reicht das Geld nicht, kommt das günstigste, das alle Angaben erfüllt. `null`, wenn gar nichts
 * zusammenpasst oder die Angaben aus dem Assistenten fehlen.
 */
export function fuerBudget(setup: Setup, budgetCent: number, welt: Welt): Setup | null {
  if (!setup.antworten) return null
  const antworten = { ...setup.antworten, budgetCent }
  const { plan } = planVon(setup, antworten, welt)
  const belegung = bestes(plan, budgetCent - festpreis(plan)) ?? guenstigstes(plan)?.belegung
  return belegung ? alsSetup(plan, belegung, antworten, { ...setup, budgetCent }) : null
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
  lautsprecher: 'Lautsprecher weglassen',
  mikrofon: 'Mikrofon weglassen',
  webcam: 'Webcam weglassen und das Handy als Kamera nehmen',
  tisch: 'Tisch weglassen',
  stuhl: 'Stuhl weglassen',
  licht: 'Licht weglassen',
  netzwerk: 'Den Router deines Internetanbieters behalten',
  tasche: 'Tasche weglassen',
}

const VERZICHT: Record<Zweck, string> = {
  gaming: 'Auf Gaming verzichten', office: 'Auf Office verzichten', schule: 'Auf Schule und Uni verzichten', programmieren: 'Aufs Programmieren verzichten',
  video: 'Auf Video und Foto verzichten', streaming: 'Aufs Streaming verzichten', server: 'Auf den Server verzichten',
}

function streichungen(a: Antworten, welt: Welt, feste: Position[], preis: number, fehltCent: number): Streichung[] {
  const ideen: { text: string; antworten: Antworten }[] = []
  for (const [teil, text] of Object.entries(STREICHBAR)) {
    const umfang = a.umfang.filter((u) => u !== teil)
    if (umfang.length > 0 && umfang.length < a.umfang.length) ideen.push({ text, antworten: { ...a, umfang } })
  }
  if (a.zwecke.length > 1) {
    for (const zweck of a.zwecke) ideen.push({ text: VERZICHT[zweck], antworten: { ...a, zwecke: a.zwecke.filter((z) => z !== zweck) } })
  }
  if (a.gaming && a.zwecke.includes('gaming') && a.gaming.aufloesung !== 'fhd') {
    ideen.push({ text: 'In Full HD statt in höherer Auflösung spielen', antworten: { ...a, gaming: { ...a.gaming, aufloesung: 'fhd' } } })
  }
  if ((arbeitsplatz(a)?.monitore ?? 1) > 1) {
    const einer = <T extends object>(angaben: T | null) => angaben && { ...angaben, monitore: 1 }
    ideen.push({ text: 'Mit nur einem Monitor beginnen', antworten: { ...a, office: einer(a.office), programmieren: einer(a.programmieren) } })
  }
  if (a.server?.ausfallsicher && a.zwecke.includes('server')) {
    ideen.push({ text: 'Mit nur einer Festplatte beginnen. Geht sie kaputt, sind die Dateien darauf weg', antworten: { ...a, server: { ...a.server, ausfallsicher: false } } })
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
