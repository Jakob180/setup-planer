import { leiteBedarfAb, type Bedarf, type Platz } from '../bedarf'
import { pruefe, type Regel, type Teil } from '../kompatibilitaet'
import type { Antworten, Kategorie, Position, Produkt, ProduktVon } from '../modell'
import { gegebenAus, type FestesTeil } from './feste'
import { PUNKTE_PRO_100_EURO, punkteEinzeln, punkteKern, punkteWunsch, type Modus } from './punkte'
import type { Belegung, Welt } from './typen'

/**
 * Der Kern bestimmt die Leistung, die Hülle muss zum Kern passen, der Rest ist unabhängig davon.
 * Diese Aufteilung hält die Suche klein und trotzdem vollständig.
 */
export const KERN = ['cpu', 'mainboard', 'ram', 'grafikkarte']
export const HUELLE = ['kuehler', 'gehaeuse', 'netzteil']

export type Plan = {
  welt: Welt
  bedarf: Bedarf
  /** Teile, die schon feststehen. Sie zählen überall mit, werden aber nie getauscht. */
  feste: Position[]
  gegeben: FestesTeil[]
  /** Alle Produkte, die auf einem Platz erlaubt sind, das billigste zuerst */
  erlaubt: Record<string, (Produkt | null)[]>
}

const preisVon = (p: Produkt | null) => p?.preis?.cent ?? 0

function erfuelltBedarf(p: Produkt, platz: Platz, b: Bedarf): boolean {
  switch (p.kategorie) {
    case 'cpu':
      return (p.daten.kerne ?? 0) >= b.cpu.minKerne
    case 'mainboard':
      return !b.wlan || p.daten.wlan === true
    case 'ram':
      return (p.daten.gbGesamt ?? 0) >= b.ramGb.min
    case 'grafikkarte':
      return (p.daten.vramGb ?? 0) >= b.minVramGb
    case 'ssd':
      return (p.daten.gb ?? 0) >= b.ssdGb.min
    case 'monitor':
      return !platz.monitor?.aufloesung || p.daten.aufloesung === platz.monitor.aufloesung
    default:
      return true
  }
}

/** Ohne `plaetze` ergeben sich die freien Plätze aus den Antworten, sonst gelten genau diese. */
export function machePlan(a: Antworten, welt: Welt, feste: Position[], plaetze?: Platz[]): Plan {
  const gegeben = gegebenAus(feste, welt)
  const ausAntworten = leiteBedarfAb(a, gegeben)
  const bedarf = plaetze ? { ...ausAntworten, plaetze } : ausAntworten
  const kaufbar = welt.katalog.filter((p) => p.preis && p.preis.lieferbar !== false)
  const erlaubt: Plan['erlaubt'] = {}
  for (const platz of bedarf.plaetze) {
    const liste: (Produkt | null)[] = kaufbar
      .filter((p) => p.kategorie === platz.kategorie && erfuelltBedarf(p, platz, bedarf))
      .filter((p) => p.kategorie !== 'cpu' || !bedarf.cpu.spieleleistungBekannt || welt.fps.prozessoren.some((c) => c.chip === p.daten.chip))
      .toSorted((x, y) => preisVon(x) - preisVon(y) || x.id.localeCompare(y.id))
    erlaubt[platz.id] = platz.kategorie === 'kuehler' ? [null, ...liste] : liste
  }
  return { welt, bedarf, feste, gegeben, erlaubt }
}

/** Was die festen Teile kosten. Steckt nicht in `preisDer`. */
export const festpreis = (plan: Plan) => plan.gegeben.reduce((s, g) => s + (g.kostet ? preisVon(g.produkt) * g.menge : 0), 0)

/** Preis der Teile auf den freien Plätzen */
export const preisDer = (plan: Plan, b: Belegung) =>
  plan.bedarf.plaetze.reduce((s, platz) => s + preisVon(b[platz.id] ?? null) * platz.menge, 0)

export function teileDer(plan: Plan, b: Belegung): Teil[] {
  const neu = plan.bedarf.plaetze.flatMap((platz) => {
    const produkt = b[platz.id]
    return produkt ? [{ produkt, menge: platz.menge }] : []
  })
  return [...neu, ...plan.gegeben.map(({ produkt, menge }) => ({ produkt, menge }))]
}

/**
 * Neue Teile müssen untereinander fehlerfrei und voll prüfbar sein. Sobald ein festes Teil
 * mitspielt, sind Warnungen und "nicht prüfbar" erlaubt und werden angezeigt, Fehler nicht.
 * Was nur feste Teile betrifft, kann die Suche nicht ändern, also hält es sie auch nicht auf.
 */
export function passt(plan: Plan, b: Belegung, nurRegeln?: Regel[]): boolean {
  const feste = new Set<Kategorie>(plan.gegeben.map((g) => g.produkt.kategorie))
  const frei = new Set<Kategorie>(plan.bedarf.plaetze.map((p) => p.kategorie))
  return pruefe(teileDer(plan, b)).every(
    (p) =>
      p.ergebnis === 'ok' ||
      (nurRegeln && !nurRegeln.includes(p.regel)) ||
      !p.betrifft.some((k) => frei.has(k)) ||
      (p.ergebnis !== 'fehler' && p.betrifft.some((k) => feste.has(k))),
  )
}

export function* kombinationen(plaetze: string[], optionen: (id: string) => (Produkt | null)[], start: Belegung = {}): Generator<Belegung> {
  const [erster, ...rest] = plaetze
  if (!erster) return yield start
  for (const p of optionen(erster)) yield* kombinationen(rest, optionen, { ...start, [erster]: p })
}

const vonKategorie = <K extends Kategorie>(plan: Plan, b: Belegung, k: K) =>
  teileDer(plan, b).find((t) => t.produkt.kategorie === k)?.produkt as ProduktVon<K> | undefined

const kernPunkte = (plan: Plan, b: Belegung, modus?: Modus) =>
  punkteKern({ cpu: vonKategorie(plan, b, 'cpu'), ram: vonKategorie(plan, b, 'ram'), karte: vonKategorie(plan, b, 'grafikkarte') }, plan.bedarf, plan.welt.fps, modus)

const platzPunkte = (plan: Plan, b: Belegung, ids: string[], modus?: Modus) =>
  plan.bedarf.plaetze.filter((p) => ids.includes(p.id)).reduce((s, platz) => s + punkteEinzeln(platz, b[platz.id] ?? null, plan.bedarf, modus), 0)

export const wunschPunkte = (plan: Plan, b: Belegung, ids = plan.bedarf.plaetze.map((p) => p.id)) =>
  plan.bedarf.plaetze.filter((p) => ids.includes(p.id)).reduce((s, platz) => s + punkteWunsch(platz, b[platz.id] ?? null, plan.bedarf), 0)

/** Leistung ohne Wünsche wie Farbe oder RGB */
export const leistung = (plan: Plan, b: Belegung, modus?: Modus) =>
  kernPunkte(plan, b, modus) + platzPunkte(plan, b, plan.bedarf.plaetze.map((p) => p.id), modus)

type Buendel = { belegung: Belegung; preis: number; punkte: number }

/** Behält nur Bündel, zu denen es kein gleich gutes oder besseres für weniger Geld gibt. */
function ohneUnterlegene(liste: Buendel[]): Buendel[] {
  const bestes: Buendel[] = []
  for (const b of liste.toSorted((x, y) => x.preis - y.preis || y.punkte - x.punkte)) {
    if (b.punkte > (bestes.at(-1)?.punkte ?? -Infinity)) bestes.push(b)
  }
  return bestes
}

/**
 * Findet die beste Belegung: Punkte minus Preis mal Mindestnutzen, nie über dem Budget.
 * Mit `nurPreis` wird stattdessen die billigste gesucht.
 */
export function bestes(plan: Plan, budgetCent: number, nurPreis = false): Belegung | null {
  const ids = plan.bedarf.plaetze.map((p) => p.id)
  const [kern, huelle] = [KERN, HUELLE].map((liste) => ids.filter((id) => liste.includes(id))) as [string[], string[]]
  const rest = ids.filter((id) => !kern.includes(id) && !huelle.includes(id))
  const optionen = (id: string) => plan.erlaubt[id] ?? []
  const punkte = (b: Belegung, eigene: string[], mitKern: boolean) =>
    nurPreis ? 0 : (mitKern ? kernPunkte(plan, b) : 0) + platzPunkte(plan, b, eigene) + wunschPunkte(plan, b, eigene)
  const buendel = (b: Belegung, eigene: string[], mitKern: boolean): Buendel => ({ belegung: b, preis: preisDer(plan, b), punkte: punkte(b, eigene, mitKern) })
  const wert = (b: Buendel) => b.punkte - (b.preis / 10_000) * PUNKTE_PRO_100_EURO

  const zubehoer = (kernTeile: Belegung) =>
    rest.reduce<Buendel[]>(
      (bisher, id) => {
        const moeglich = optionen(id).filter((p) => passt(plan, { ...kernTeile, [id]: p }, ['m2', 'monitoranschluss']))
        return ohneUnterlegene(bisher.flatMap((b) => moeglich.map((p) => {
          const neu = buendel({ [id]: p }, [id], false)
          return { belegung: { ...b.belegung, [id]: p }, preis: b.preis + neu.preis, punkte: b.punkte + neu.punkte }
        })))
      },
      [{ belegung: {}, preis: 0, punkte: 0 }],
    )
  const zubehoerMerker = new Map<string, Buendel[]>()

  let sieger: { belegung: Belegung; wert: number; preis: number } | null = null
  for (const k of kombinationen(kern, optionen)) {
    if (!passt(plan, k, ['sockel', 'ram-typ', 'ram-plaetze', 'bildausgabe'])) continue
    const kernBuendel = buendel(k, kern, true)
    if (kernBuendel.preis > budgetCent) continue

    // Das Zubehör hängt nur an den Anschlüssen des Kerns. Gleiche Anschlüsse, gleiches Ergebnis.
    const schluessel = JSON.stringify([vonKategorie(plan, k, 'grafikkarte')?.daten.anschluesse, vonKategorie(plan, k, 'mainboard')?.daten.bildAusgaenge, vonKategorie(plan, k, 'mainboard')?.daten.m2Plaetze])
    if (!zubehoerMerker.has(schluessel)) zubehoerMerker.set(schluessel, zubehoer(k))

    const huellen = [...kombinationen(huelle, optionen)].filter((h) => passt(plan, { ...k, ...h })).map((h) => buendel(h, huelle, false))
    for (const h of ohneUnterlegene(huellen)) {
      for (const z of zubehoerMerker.get(schluessel)!) {
        const preis = kernBuendel.preis + h.preis + z.preis
        if (preis > budgetCent) break
        const gesamt = wert(kernBuendel) + wert(h) + wert(z)
        if (sieger && (gesamt < sieger.wert - 1e-9 || (Math.abs(gesamt - sieger.wert) <= 1e-9 && preis >= sieger.preis))) continue
        const belegung = { ...k, ...h.belegung, ...z.belegung }
        if (passt(plan, belegung)) sieger = { belegung, wert: gesamt, preis }
      }
    }
  }
  return sieger?.belegung ?? null
}
