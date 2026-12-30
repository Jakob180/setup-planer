import { HABE_GRUND, festeAus, frischeBegruendungen, geordnet, vorhandeneAus, type Welt } from '../empfehlung'
import { istGekauft } from '../kauf/kosten'
import { MEHRFACH, PC_TEILE, UMFANG, freieId, leereNotizen, type Antworten, type Gaming, type Kategorie, type Position, type Privat, type Produkt, type Setup } from '../modell'

export { bestandswert, marktplaetze } from './bestand'

/**
 * Alle Änderungen, die man von Hand an einem Setup macht. Jede gibt ein neues Setup zurück und lässt das alte,
 * wie es war. So ist "Rückgängig" nichts weiter als das vorige Setup.
 */

export const leeresSetup = (id: string, name: string): Setup => ({ version: 1, id, name, budgetCent: null, gaming: null, antworten: null, positionen: [] })

/** Was man entfernt, soll beim Neuplanen nicht wiederkommen, was man dazunimmt, schon. Der PC zählt als Ganzes. */
function umfangNach(umfang: Antworten['umfang'], vorher: Position[], nachher: Position[]): Antworten['umfang'] {
  const neu = UMFANG.filter((u) => {
    const [davor, danach] = [vorher, nachher].map((liste) => liste.some((p) => p.kategorie === u))
    return davor === danach ? umfang.includes(u) : danach
  })
  return neu.length > 0 ? neu : umfang
}

/** Nach jeder Änderung: Reihenfolge, Antworten und Begründungen wieder stimmig machen. */
function mit(setup: Setup, positionen: Position[], welt: Welt): Setup {
  const antworten = setup.antworten && { ...setup.antworten, umfang: umfangNach(setup.antworten.umfang, setup.positionen, positionen), vorhanden: vorhandeneAus(positionen, welt) }
  return frischeBegruendungen({ ...setup, antworten, positionen: geordnet(positionen) }, welt)
}

const aendere = (setup: Setup, id: string, neu: (p: Position) => Position) => setup.positionen.map((p) => (p.id === id ? neu(p) : p))

/** Welches Teil ein neues ersetzt: das am genannten Platz oder, wenn es nur eines geben darf, das bisherige. */
export function ersetztes(setup: Setup, kategorie: Kategorie, platz: string | undefined): Position | undefined {
  const gleiche = setup.positionen.filter((p) => p.kategorie === kategorie)
  return gleiche.find((p) => p.id === platz) ?? (MEHRFACH.includes(kategorie) ? undefined : gleiche[0])
}

export type Wahl = {
  kategorie: Kategorie
  teil: Position['teil']
  /** Id der Position, die ersetzt wird. Ohne kommt bei SSD, Monitor und RAM ein weiteres Teil dazu. */
  statt?: string
  status?: 'will' | 'habe'
  /** Ohne Angabe bleibt die Menge des ersetzten Teils. */
  menge?: number
  privat?: Privat
}

/** Setzt ein Teil ein. Selbst Gewähltes gilt als festgelegt, bis man es wieder freigibt. */
export function setze(setup: Setup, { kategorie, teil, statt, status = 'will', menge, privat }: Wahl, welt: Welt): Setup {
  const alt = ersetztes(setup, kategorie, statt)
  const andere = setup.positionen.filter((p) => p !== alt)
  // Ein Teil aus dem jetzigen Setup gibt seinen Platz auf, die Id zeigt ja auf das alte Teil.
  const id = alt?.status === status ? alt.id : freieId(kategorie, andere.map((p) => p.id))
  return mit(setup, [...andere, { id, kategorie, menge: menge ?? alt?.menge ?? 1, teil, status, fixiert: true, begruendung: null, ...(privat && { privat }) }], welt)
}

export const entferne = (setup: Setup, id: string, welt: Welt) => mit(setup, setup.positionen.filter((p) => p.id !== id), welt)

export const setzeMenge = (setup: Setup, id: string, menge: number, welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => ({ ...p, menge: Math.max(1, menge) })), welt)

/** Festgelegte Teile lassen Assistent, "Günstiger" und "Stärker" in Ruhe. */
export const fixiere = (setup: Setup, id: string, fixiert: boolean, welt: Welt) => mit(setup, aendere(setup, id, (p) => ({ ...p, fixiert })), welt)

/** Berichtigt die Angaben zu einem selbst eingetragenen Teil. Alles andere daran bleibt. */
export const bearbeite = (setup: Setup, id: string, produkt: Produkt, welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => ({ ...p, teil: { art: 'eigen', produkt } })), welt)

/** „Habe ich“ kostet nichts mehr. Kaufdaten bleiben bei jedem Wechsel gemerkt. */
export const setzeStatus = (setup: Setup, id: string, status: Position['status'], welt: Welt) =>
  mit(setup, aendere(setup, id, (p) => ({
    ...p, status, begruendung: status === 'habe' ? HABE_GRUND : p.begruendung === HABE_GRUND ? null : p.begruendung,
  })), welt)

/** Bezahlter Betrag, Kaufdatum, Notiz und was sonst nur den Nutzer angeht. Ist alles leer, verschwindet der Block. */
export const setzePrivat = (setup: Setup, id: string, angaben: Partial<Privat>): Setup => ({
  ...setup,
  positionen: aendere(setup, id, ({ privat, ...p }) => {
    const neu = { ...leereNotizen, ...privat, ...angaben }
    return Object.values(neu).every((w) => w === null) ? p : { ...p, privat: neu }
  }),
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

/** Steht im Plan, gehört aber zum jetzigen Setup. Ändern lässt es sich nur dort. */
export const folgtBestand = (p: Position) => p.id.startsWith(HABE)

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

/** Trägt ein gekauftes Teil beim jetzigen Setup ein, samt Kaufdaten. Was es gebraucht wert ist, weiß noch niemand. */
export const ausKauf = (bestand: Setup, { kategorie, teil, menge, privat }: Position, welt: Welt, statt?: string): Setup =>
  setze(bestand, { kategorie, teil, statt, menge, status: 'habe', ...(privat && { privat: { ...privat, wertCent: null } }) }, welt)

/** Übernimmt Änderungen am jetzigen Setup in den Plan. Was es dort nicht mehr gibt, fällt auch hier weg. */
export function gleicheAb(plan: Setup, bestand: Setup, welt: Welt): Setup {
  if (!plan.positionen.some(folgtBestand)) return plan
  const positionen = plan.positionen.flatMap((p) => {
    if (!folgtBestand(p)) return [p]
    const quelle = bestand.positionen.find((b) => HABE + b.id === p.id)
    return quelle ? [alsVorhanden(quelle)] : []
  })
  return mit(plan, positionen, welt)
}

/** Löst einen Plan von dem jetzigen Setup, zu dem er gehört hat. Vorhandenes bleibt vorhanden, folgt aber niemandem mehr. */
export function trenne(plan: Setup): Setup {
  const vergeben = plan.positionen.map((p) => p.id)
  return {
    ...plan,
    positionen: plan.positionen.map((p) => {
      if (!folgtBestand(p)) return p
      const id = freieId(p.kategorie, vergeben)
      vergeben.push(id)
      return { ...p, id }
    }),
  }
}

/**
 * Was der Assistent nicht anrührt: Bestelltes und Gekauftes immer, dazu angehakte Teile aus dem Bestand und auf Wunsch
 * alles, was im Plan festgelegt ist.
 */
export function festeFuerPlan(plan: Setup, bestand: Setup, vorhanden: string[], behalten: boolean): Position[] {
  const ohneDoppelte = (neue: Position[], da: Position[]) => neue.filter((p) => MEHRFACH.includes(p.kategorie) || !da.some((d) => d.kategorie === p.kategorie))
  const gekauft = plan.positionen.filter(istGekauft)
  const habe = ohneDoppelte(bestand.positionen.filter((p) => vorhanden.includes(p.id)).map(alsVorhanden), gekauft)
  const gewaehlt = behalten ? ohneDoppelte(festeAus(plan).filter((p) => p.status === 'will'), habe) : []
  return [...habe, ...gekauft, ...gewaehlt]
}

/** Positionen, die neu dazugekommen sind oder jetzt ein anderes Teil oder eine andere Anzahl haben */
export function geaendert(alt: Setup, neu: Setup): string[] {
  const kennung = ({ teil, menge }: Position) => `${menge} ${teil.art === 'katalog' ? teil.produktId : teil.produkt.id}`
  const vorher = new Map(alt.positionen.map((p) => [p.id, kennung(p)]))
  return neu.positionen.filter((p) => vorher.get(p.id) !== kennung(p)).map((p) => p.id)
}

/* ---------- Vollständigkeit ---------- */

const UNVERZICHTBAR: Kategorie[] = ['cpu', 'mainboard', 'ram', 'ssd', 'netzteil', 'gehaeuse']

/**
 * Teile, ohne die ein begonnener PC oder ein NAS nicht läuft. Kühler und Grafikkarte fehlen hier absichtlich:
 * Ob man sie braucht, hängt vom Prozessor ab, das klären die Kompatibilitätsregeln.
 */
export function fehlt(setup: Setup): Kategorie[] {
  const da = new Set(setup.positionen.map((p) => p.kategorie))
  return [
    ...(PC_TEILE.some((k) => da.has(k)) ? UNVERZICHTBAR.filter((k) => !da.has(k)) : []),
    ...(da.has('nas') && !da.has('festplatte') ? ['festplatte' as const] : []),
  ]
}
