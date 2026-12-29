import { leiteBedarfAb, type Bedarf, type Platz } from '../bedarf'
import { WEICH, pruefe, regelnZu, type Regel, type Teil } from '../kompatibilitaet'
import { KATEGORIEN, leeresProdukt, type Antworten, type DatenVon, type Kategorie, type Position, type Produkt, type ProduktVon } from '../modell'
import { gegebenAus, type FestesTeil } from './feste'
import { PUNKTE_PRO_100_EURO, punkteEinzeln, punkteKern, punkteWunsch, type Modus } from './punkte'
import type { Belegung, Welt } from './typen'

/**
 * Der Kern bestimmt die Leistung, die Hülle muss zum Kern passen, der Rest ist unabhängig davon.
 * Diese Aufteilung hält die Suche klein und trotzdem vollständig.
 */
export const KERN = ['cpu', 'mainboard', 'ram', 'grafikkarte', 'laptop']
export const HUELLE = ['kuehler', 'gehaeuse', 'netzteil']

export type Plan = {
  welt: Welt
  bedarf: Bedarf
  /** Teile, die schon feststehen. Sie zählen überall mit, werden aber nie getauscht. */
  feste: Position[]
  gegeben: FestesTeil[]
  /** Alle Produkte, die auf einem Platz erlaubt sind, das billigste zuerst */
  erlaubt: Record<string, (Produkt | null)[]>
  /** Welche Kategorien feststehen und welche noch zu besetzen sind */
  kategorien: { feste: Set<Kategorie>; frei: Set<Kategorie> }
  /** Schon berechnete Hüllen, siehe `passendeHuellen` */
  huellen: Map<string, Belegung[]>
}

/** Bei diesen Regeln wird nichts besser, wenn noch ein Teil dazukommt. Sie dürfen halbe Kombinationen verwerfen. */
const FRUEH: Regel[] = ['sockel', 'ram-typ', 'ram-plaetze']
/** Regeln, bei denen Kühler, Gehäuse oder Netzteil mitreden. Ob die Festplatten hineinpassen, klärt schon `erfuelltBedarf`. */
export const HUELLE_REGELN: Regel[] = regelnZu(HUELLE as Kategorie[]).filter((r) => r !== 'festplatten')
/** Was SSD, Monitor und alles andere außerhalb von Kern und Hülle mit dem Kern verbindet */
const ZUBEHOER_REGELN: Regel[] = ['m2', 'monitoranschluss', 'taschen-groesse']
export const KERN_REGELN = regelnZu(KATEGORIEN).filter((r) => !HUELLE_REGELN.includes(r))

const preisVon = (p: Produkt | null) => p?.preis?.cent ?? 0

/** `plattenImPc`: So viele Festplatten müssen in Gehäuse und Mainboard Platz finden. */
function erfuelltBedarf(p: Produkt, platz: Platz, b: Bedarf, plattenImPc: number): boolean {
  if (platz.arten && !platz.arten.includes(artVon(p) ?? '')) return false
  switch (p.kategorie) {
    case 'cpu':
      return (p.daten.kerne ?? 0) >= b.cpu.minKerne
    case 'mainboard':
      return (!b.wlan || p.daten.wlan === true) && (p.daten.sataPlaetze ?? 0) >= plattenImPc
    case 'gehaeuse':
      return (p.daten.festplattenPlaetze ?? 0) >= plattenImPc
    case 'ram':
      return (p.daten.gbGesamt ?? 0) >= b.ramGb.min
    case 'grafikkarte':
      return (p.daten.vramGb ?? 0) >= b.minVramGb && (!b.nurNvidia || istNvidia(p.daten.chip))
    case 'ssd':
      return (p.daten.gb ?? 0) >= b.ssdGb.min
    case 'monitor':
      return !platz.monitor?.aufloesung || p.daten.aufloesung === platz.monitor.aufloesung
    case 'laptop':
      return laptopGenuegt(p.daten, b)
    case 'nas':
      return !b.server || ((p.daten.schaechte ?? 0) >= b.server.platten && (p.daten.ramGb ?? 0) >= b.server.nasRamGb.min)
    case 'festplatte':
      return !b.server || ((p.daten.gb ?? 0) >= b.server.platteGb && p.daten.dauerbetrieb === true)
    case 'mikrofon':
      // Ein XLR-Mikrofon braucht ein Audio-Interface, das wir nicht im Katalog haben.
      return p.daten.anschluss === 'usb'
    default:
      return true
  }
}

const kaufbar = (p: Produkt) => p.preis !== null && p.preis.lieferbar !== false
export const tascheMoeglich = (welt: Welt, zoll: number) => welt.katalog.some((p) => p.kategorie === 'tasche' && kaufbar(p) && (p.daten.maxZoll ?? 0) >= zoll)
const istNvidia = (chip: string | null) => /^(rtx|gtx)/i.test(chip ?? '')
export const artVon = (p: Produkt): string | null => ('art' in p.daten ? p.daten.art : null)

function laptopGenuegt(d: DatenVon<'laptop'>, b: Bedarf): boolean {
  return (d.kerne ?? 0) >= b.cpu.minKerne && (d.ramGb ?? 0) >= b.ramGb.min && (d.ssdGb ?? 0) >= b.ssdGb.min && (d.vramGb ?? 0) >= b.minVramGb &&
    (!b.nurNvidia || /\b(rtx|gtx)\b/i.test(d.grafik ?? '')) &&
    (!b.laptop.mitSystem || (d.system !== null && d.system !== 'ohne')) &&
    (!b.laptop.nurWindows || d.system === 'windows' || d.system === 'ohne') &&
    (!b.laptop.keinArm || !/snapdragon/i.test(d.prozessor ?? ''))
}

/** Ohne `plaetze` ergeben sich die freien Plätze aus den Antworten, sonst gelten genau diese. */
export function machePlan(a: Antworten, welt: Welt, feste: Position[], plaetze?: Platz[]): Plan {
  const gegeben = gegebenAus(feste, welt)
  const ausAntworten = leiteBedarfAb(a, gegeben)
  const bedarf = plaetze ? { ...ausAntworten, plaetze } : ausAntworten
  const erlaubt: Plan['erlaubt'] = {}
  const hatNas = bedarf.plaetze.some((p) => p.kategorie === 'nas') || gegeben.some((g) => g.produkt.kategorie === 'nas')
  const platten = [...bedarf.plaetze, ...gegeben.map((g) => ({ kategorie: g.produkt.kategorie, menge: g.menge }))]
    .reduce((s, p) => s + (p.kategorie === 'festplatte' ? p.menge : 0), 0)
  // Steht schon fest, wo die Platten hinkommen, und ist dort zu wenig Platz, hilft keine Platte aus dem Katalog.
  const keinPlatz = gegeben.length > 0 && !bedarf.plaetze.some((p) => p.kategorie === 'nas') &&
    pruefe([...gegeben.filter((g) => g.produkt.kategorie !== 'festplatte'), { produkt: leeresProdukt('festplatte', 'x'), menge: platten }], ['festplatten'])
      .some((p) => p.ergebnis === 'fehler')
  for (const platz of bedarf.plaetze) {
    const liste: (Produkt | null)[] = welt.katalog
      .filter(kaufbar)
      .filter((p) => p.kategorie === platz.kategorie && erfuelltBedarf(p, platz, bedarf, hatNas ? 0 : platten))
      .filter((p) => p.kategorie !== 'cpu' || !bedarf.cpu.spieleleistungBekannt || welt.fps.prozessoren.some((c) => c.chip === p.daten.chip))
      .toSorted((x, y) => preisVon(x) - preisVon(y) || x.id.localeCompare(y.id))
    erlaubt[platz.id] = platz.kategorie === 'kuehler' ? [null, ...liste] : platz.kategorie === 'festplatte' && keinPlatz ? [] : liste
  }
  // Für sehr große Laptops gibt es keine Tasche. Dann wird ohne geplant, und `bewerte` sagt es dazu.
  const laptops = [...(erlaubt.laptop ?? []), ...gegeben.map((g) => g.produkt)].filter((p) => p?.kategorie === 'laptop')
  if (!plaetze && laptops.length > 0 && laptops.every((l) => l.daten.zoll && !tascheMoeglich(welt, l.daten.zoll))) {
    bedarf.plaetze = bedarf.plaetze.filter((p) => p.kategorie !== 'tasche')
  }
  const kategorien = { feste: new Set(gegeben.map((g) => g.produkt.kategorie)), frei: new Set(bedarf.plaetze.map((p) => p.kategorie)) }
  return { welt, bedarf, feste, gegeben, erlaubt, kategorien, huellen: new Map() }
}

/** Was die festen Teile kosten. Steckt nicht in `preisDer`. */
export const festpreis = (plan: Plan) => plan.gegeben.reduce((s, g) => s + g.kostenCent, 0)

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
  const { feste, frei } = plan.kategorien
  return pruefe(teileDer(plan, b), nurRegeln).every(
    (p) =>
      p.ergebnis === 'ok' ||
      WEICH.includes(p.regel) ||
      !p.betrifft.some((k) => frei.has(k)) ||
      (p.ergebnis !== 'fehler' && p.betrifft.some((k) => feste.has(k))),
  )
}

/** Alle Regeln, bei denen nicht alles in Ordnung ist: Fehler, Warnungen und was sich nicht prüfen lässt */
export const auffaellig = (plan: Plan, b: Belegung, nurRegeln?: Regel[]): Regel[] =>
  pruefe(teileDer(plan, b), nurRegeln).filter((p) => p.ergebnis !== 'ok').map((p) => p.regel)

/** Mit `gilt` fallen halbe Kombinationen weg, sobald sie nicht mehr aufgehen können. */
export function* kombinationen(
  plaetze: string[], optionen: (id: string) => (Produkt | null)[], start: Belegung = {}, gilt: (b: Belegung) => boolean = () => true,
): Generator<Belegung> {
  const [erster, ...rest] = plaetze
  if (!erster) return yield start
  for (const p of optionen(erster)) {
    const b = { ...start, [erster]: p }
    if (gilt(b)) yield* kombinationen(rest, optionen, b, gilt)
  }
}

const vonKategorie = <K extends Kategorie>(plan: Plan, b: Belegung, k: K) =>
  teileDer(plan, b).find((t) => t.produkt.kategorie === k)?.produkt as ProduktVon<K> | undefined

const kernPunkte = (plan: Plan, b: Belegung, modus?: Modus) =>
  punkteKern({
    cpu: vonKategorie(plan, b, 'cpu'), ram: vonKategorie(plan, b, 'ram'), karte: vonKategorie(plan, b, 'grafikkarte'), laptop: vonKategorie(plan, b, 'laptop'),
  }, plan.bedarf, plan.welt.fps, modus)

const platzPunkte = (plan: Plan, b: Belegung, ids: string[], modus?: Modus) =>
  plan.bedarf.plaetze.filter((p) => ids.includes(p.id)).reduce((s, platz) => s + punkteEinzeln(platz, b[platz.id] ?? null, plan.bedarf, modus), 0)

export const wunschPunkte = (plan: Plan, b: Belegung, ids = plan.bedarf.plaetze.map((p) => p.id)) =>
  plan.bedarf.plaetze.filter((p) => ids.includes(p.id)).reduce((s, platz) => s + punkteWunsch(platz, b[platz.id] ?? null, plan.bedarf), 0)

/** Leistung ohne Wünsche wie Farbe oder RGB */
export const leistung = (plan: Plan, b: Belegung, modus?: Modus) =>
  kernPunkte(plan, b, modus) + platzPunkte(plan, b, plan.bedarf.plaetze.map((p) => p.id), modus)

/**
 * Alle Kombinationen aus Kühler, Gehäuse und Netzteil, die zu diesem Kern passen, die billigste zuerst. Sie hängen nur an
 * Prozessor, Grafikkarte und dem Format des Mainboards, deshalb reicht es, sie dafür einmal auszurechnen.
 */
export function passendeHuellen(plan: Plan, kern: Belegung): Belegung[] {
  const [cpu, karte, board] = (['cpu', 'grafikkarte', 'mainboard'] as const).map((k) => vonKategorie(plan, kern, k))
  const schluessel = [cpu?.id, karte?.id, board?.kategorie === 'mainboard' && board.daten.format].join('|')
  const bekannt = plan.huellen.get(schluessel)
  if (bekannt) return bekannt
  const ids = plan.bedarf.plaetze.map((p) => p.id).filter((id) => HUELLE.includes(id))
  const nurKern = Object.fromEntries(Object.entries(kern).filter(([id]) => !HUELLE.includes(id)))
  const liste = [...kombinationen(ids, (id) => plan.erlaubt[id] ?? [])]
    .filter((h) => passt(plan, { ...nurKern, ...h }, HUELLE_REGELN))
    .toSorted((x, y) => preisDer(plan, x) - preisDer(plan, y))
  plan.huellen.set(schluessel, liste)
  return liste
}

/** Passt alles außer vielleicht Kühler, Gehäuse und Netzteil? Wenn nicht, hilft auch keine andere Hülle. */
export const kernPasst = (plan: Plan, b: Belegung) => passt(plan, b, KERN_REGELN)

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
 *
 * Kern, Hülle und Rest beeinflussen einander nur über die Regeln, die hier einzeln geprüft werden. Deshalb darf jeder Teil
 * für sich optimiert werden, und das Ergebnis ist trotzdem das beste von allen (tests/suche.test.ts rechnet es nach).
 */
export function bestes(plan: Plan, budgetCent: number, nurPreis = false): Belegung | null {
  const ids = plan.bedarf.plaetze.map((p) => p.id)
  const [kern, huelle] = [KERN, HUELLE].map((liste) => ids.filter((id) => liste.includes(id))) as [string[], string[]]
  const rest = ids.filter((id) => !kern.includes(id) && !huelle.includes(id))
  const optionen = (id: string) => plan.erlaubt[id] ?? []
  const punkte = (b: Belegung, eigene: string[], mitKern: boolean) =>
    nurPreis ? 0 : (mitKern ? kernPunkte(plan, b) : 0) + platzPunkte(plan, b, eigene) + wunschPunkte(plan, b, eigene)
  const buendel = (b: Belegung, eigene: string[], mitKern = false): Buendel => ({ belegung: b, preis: preisDer(plan, b), punkte: punkte(b, eigene, mitKern) })
  const wert = (b: Buendel) => b.punkte - (b.preis / 10_000) * PUNKTE_PRO_100_EURO

  /** Je Platz das Beste und das Billigste, ohne auf die übrigen zu achten: mehr kann nie herauskommen. */
  const einzeln = [...huelle, ...rest].map((id) => optionen(id).map((p) => buendel({ [id]: p }, [id])))
  if (einzeln.some((liste) => liste.length === 0)) return null
  const summe = (zahl: (liste: Buendel[]) => number) => einzeln.reduce((s, liste) => s + zahl(liste), 0)
  const hoechstwert = summe((liste) => Math.max(...liste.map(wert)))
  const mindestpreis = summe((liste) => Math.min(...liste.map((b) => b.preis)))

  const zubehoer = (kernTeile: Belegung) =>
    rest.reduce<Buendel[]>(
      (bisher, id) => {
        const moeglich = optionen(id).filter((p) => passt(plan, { ...kernTeile, [id]: p }, ZUBEHOER_REGELN)).map((p) => buendel({ [id]: p }, [id]))
        return ohneUnterlegene(bisher.flatMap((b) => moeglich.map((neu) => ({
          belegung: { ...b.belegung, ...neu.belegung }, preis: b.preis + neu.preis, punkte: b.punkte + neu.punkte,
        }))))
      },
      [{ belegung: {}, preis: 0, punkte: 0 }],
    ).toSorted((x, y) => wert(y) - wert(x) || x.preis - y.preis)
  const merke = <T>(rechne: (k: Belegung) => T, schluessel: (k: Belegung) => unknown[]) => {
    const merker = new Map<string, T>()
    return (k: Belegung) => {
      const s = JSON.stringify(schluessel(k))
      if (!merker.has(s)) merker.set(s, rechne(k))
      return merker.get(s)!
    }
  }
  // Das Zubehör hängt nur an den Anschlüssen des Kerns und an der Größe des Laptops. Sind sie gleich, ist es auch das Ergebnis.
  const zubehoerZu = merke(zubehoer, (k) => [
    vonKategorie(plan, k, 'grafikkarte')?.daten.anschluesse, vonKategorie(plan, k, 'mainboard')?.daten.bildAusgaenge, vonKategorie(plan, k, 'mainboard')?.daten.m2Plaetze,
    vonKategorie(plan, k, 'laptop')?.daten.zoll,
  ])
  const huelleZu = merke(
    (k) => ohneUnterlegene(passendeHuellen(plan, k).map((h) => buendel(h, huelle))),
    (k) => [vonKategorie(plan, k, 'cpu')?.id, vonKategorie(plan, k, 'grafikkarte')?.id, vonKategorie(plan, k, 'mainboard')?.daten.format],
  )

  const kerne = [...kombinationen(kern, optionen, {}, (b) => passt(plan, b, FRUEH))]
    .map((k) => buendel(k, kern, true))
    .filter((k) => k.preis + mindestpreis <= budgetCent)
    .toSorted((x, y) => wert(y) - wert(x))

  let sieger: { belegung: Belegung; wert: number; preis: number } | null = null
  for (const k of kerne) {
    if (sieger && wert(k) + hoechstwert < sieger.wert - 1e-9) break
    if (!passt(plan, k.belegung, ['bildausgabe'])) continue
    for (const h of huelleZu(k.belegung)) {
      for (const z of zubehoerZu(k.belegung)) {
        const gesamt = wert(k) + wert(h) + wert(z)
        const preis = k.preis + h.preis + z.preis
        if (sieger && gesamt < sieger.wert - 1e-9) break
        if (preis > budgetCent || (sieger && gesamt <= sieger.wert + 1e-9 && preis >= sieger.preis)) continue
        const belegung = { ...k.belegung, ...h.belegung, ...z.belegung }
        if (passt(plan, belegung)) sieger = { belegung, wert: gesamt, preis }
      }
    }
  }
  return sieger?.belegung ?? null
}
