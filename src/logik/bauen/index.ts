import { HABE_GRUND, festeAus, frischeBegruendungen, geordnet, vorhandeneAus, type Welt } from '../empfehlung'
import { MEHRFACH, PC_TEILE, freieId, leereNotizen, type Gaming, type Kategorie, type Position, type Produkt, type Setup } from '../modell'

export { bestandswert, marktplaetze } from './bestand'

/**
 * Alle Änderungen, die man von Hand an einem Setup macht. Jede gibt ein neues Setup zurück und lässt das alte,
 * wie es war. So ist "Rückgängig" nichts weiter als das vorige Setup.
 */

export const leeresSetup = (id: string, name: string): Setup => ({ version: 1, id, name, budgetCent: null, gaming: null, antworten: null, positionen: [] })

/** Nach jeder Änderung: Reihenfolge, vorhandene Teile in den Antworten und Begründungen wieder stimmig machen. */
function mit(setup: Setup, positionen: Position[], welt: Welt): Setup {
  const antworten = setup.antworten && { ...setup.antworten, vorhanden: vorhandeneAus(positionen, welt) }
  return frischeBegruendungen({ ...setup, antworten, positionen: geordnet(positionen) }, welt)
}

const aendere = (setup: Setup, id: string, neu: (p: Position) => Position) => setup.positionen.map((p) => (p.id === id ? neu(p) : p))

/** Welches Teil ein neues ersetzt: das genannte oder, wenn es nur eines geben darf, das bisherige. */
const ersetztes = (setup: Setup, kategorie: Kategorie, statt: string | undefined) =>
  setup.positionen.find((p) => (statt === undefined ? p.kategorie === kategorie && !MEHRFACH.includes(kategorie) : p.id === statt))

export type Wahl = {
  kategorie: Kategorie
  teil: Position['teil']
  /** Id der Position, die ersetzt wird. Ohne kommt bei SSD, Monitor und RAM ein weiteres Teil dazu. */
  statt?: string
  status?: 'will' | 'habe'
}

/** Setzt ein Teil ein. Selbst Gewähltes gilt als festgelegt, bis man es wieder freigibt. */
export function setze(setup: Setup, { kategorie, teil, statt, status = 'will' }: Wahl, welt: Welt): Setup {
  const alt = ersetztes(setup, kategorie, statt)
  const andere = setup.positionen.filter((p) => p !== alt)
  // Ein Teil aus dem jetzigen Setup gibt seinen Platz auf, die Id zeigt ja auf das alte Teil.
  const id = alt?.status === status ? alt.id : freieId(kategorie, andere.map((p) => p.id))
  return mit(setup, [...andere, { id, kategorie, menge: alt?.menge ?? 1, teil, status, fixiert: true, begruendung: null }], welt)
}

export const entferne = (setup: Setup, id: string, welt: Welt) => mit(setup, setup.positionen.filter((p) => p.id !== id), welt)

export const setzeMenge = (setup: Setup, id: string, menge: number, welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => ({ ...p, menge: Math.max(1, menge) })), welt)

/** Festgelegte Teile lassen Assistent, "Günstiger" und "Stärker" in Ruhe. */
export const fixiere = (setup: Setup, id: string, fixiert: boolean, welt: Welt) => mit(setup, aendere(setup, id, (p) => ({ ...p, fixiert })), welt)

/** Berichtigt die Angaben zu einem selbst eingetragenen Teil. Alles andere daran bleibt. */
export const bearbeite = (setup: Setup, id: string, produkt: Produkt, welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => ({ ...p, teil: { art: 'eigen', produkt } })), welt)

export const setzeWert = (setup: Setup, id: string, wertCent: number | null): Setup => ({
  ...setup, positionen: aendere(setup, id, (p) => ({ ...p, privat: { ...(p.privat ?? leereNotizen), wertCent } })),
})

/** Trägt bei einem eigenen Teil den Preis nach. `heute` ist das Datum, an dem er gilt. */
export const setzePreis = (setup: Setup, id: string, cent: number | null, heute: string, welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => (p.teil.art !== 'eigen' ? p : {
    ...p, teil: { art: 'eigen', produkt: { ...p.teil.produkt, preis: cent === null ? null : { ...(p.teil.produkt.preis ?? { haendler: null, url: null }), cent, datum: heute, lieferbar: null } } },
  })), welt)

export const setzeBudget = (setup: Setup, budgetCent: number | null): Setup => ({
  ...setup, budgetCent, antworten: setup.antworten && budgetCent !== null ? { ...setup.antworten, budgetCent } : setup.antworten,
})

export const setzeGaming = (setup: Setup, gaming: Gaming | null): Setup => ({
  ...setup, gaming, antworten: gaming && setup.antworten?.zwecke.includes('gaming') ? { ...setup.antworten, gaming } : setup.antworten,
})

/* ---------- Plan und jetziges Setup ---------- */

const HABE = 'habe-'

/** So steht ein Teil aus dem jetzigen Setup im Plan. Eingetragene Werte und Notizen bleiben beim Bestand. */
function alsVorhanden({ id, kategorie, menge, teil }: Position): Position {
  return { id: HABE + id, kategorie, menge, teil, status: 'habe', fixiert: true, begruendung: HABE_GRUND }
}

/** Verwendet ein Teil aus dem jetzigen Setup im Plan weiter. */
export function uebernimm(plan: Setup, vonBestand: Position, welt: Welt, statt?: string): Setup {
  const neu = alsVorhanden(vonBestand)
  const alt = ersetztes(plan, neu.kategorie, statt)
  return mit(plan, [...plan.positionen.filter((p) => p !== alt && p.id !== neu.id), neu], welt)
}

/** Übernimmt Änderungen am jetzigen Setup in den Plan. Was es dort nicht mehr gibt, fällt auch hier weg. */
export function gleicheAb(plan: Setup, bestand: Setup, welt: Welt): Setup {
  if (!plan.positionen.some((p) => p.id.startsWith(HABE))) return plan
  const positionen = plan.positionen.flatMap((p) => {
    if (!p.id.startsWith(HABE)) return [p]
    const quelle = bestand.positionen.find((b) => HABE + b.id === p.id)
    return quelle ? [alsVorhanden(quelle)] : []
  })
  return mit(plan, positionen, welt)
}

/** Was der Assistent nicht anrührt: angehakte Teile aus dem Bestand und auf Wunsch alles, was im Plan festgelegt ist. */
export function festeFuerPlan(plan: Setup, bestand: Setup, vorhanden: string[], behalten: boolean): Position[] {
  const habe = bestand.positionen.filter((p) => vorhanden.includes(p.id)).map(alsVorhanden)
  const doppelt = (p: Position) => !MEHRFACH.includes(p.kategorie) && habe.some((h) => h.kategorie === p.kategorie)
  const gewaehlt = behalten ? festeAus(plan).filter((p) => p.status !== 'habe' && !doppelt(p)) : []
  return [...habe, ...gewaehlt]
}

/* ---------- Vollständigkeit ---------- */

const UNVERZICHTBAR: Kategorie[] = ['cpu', 'mainboard', 'ram', 'ssd', 'netzteil', 'gehaeuse']

/**
 * Teile, ohne die ein begonnener PC nicht läuft. Kühler und Grafikkarte fehlen hier absichtlich:
 * Ob man sie braucht, hängt vom Prozessor ab, das klären die Kompatibilitätsregeln.
 */
export function fehlt(setup: Setup): Kategorie[] {
  const da = new Set(setup.positionen.map((p) => p.kategorie))
  return PC_TEILE.some((k) => da.has(k)) ? UNVERZICHTBAR.filter((k) => !da.has(k)) : []
}
