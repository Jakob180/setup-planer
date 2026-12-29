import { leeresSetup, setze, uebernimm } from '../bauen'
import { NEBENMONITOR, arbeitsplatz, monitorBedarf, type Bedarf, type Platz } from '../bedarf'
import { produktVon, type Welt } from '../empfehlung'
import { PUNKTE_PRO_100_EURO, punkteEinzeln, punkteKern, punkteWunsch } from '../empfehlung/punkte'
import { HUELLE, kombinationen, machePlan } from '../empfehlung/suche'
import type { FpsTabellen } from '../fps'
import { WEICH, pruefe, regelnZu, type Pruefung, type Regel } from '../kompatibilitaet'
import { KATEGORIEN, PC_TEILE, freieId, leeresProdukt, type Antworten, type Gaming, type Kategorie, type Produkt, type Setup } from '../modell'
import { erstes, gesamtGb, hoechsteFps, istNvidia, nutzenVon, wenigerScharf } from './nutzen'

export { entwurfFuer } from './fragen'

/**
 * Was bringt am meisten fürs Geld? Jeder Vorschlag tauscht oder ergänzt eine Sache und nimmt mit, was dafür noch nötig ist.
 * Gemessen wird mit denselben Punkten wie bei der Empfehlung. Die Regeln stehen in docs/regeln.md.
 */

export type UpgradeTeil = {
  kategorie: Kategorie
  produkt: Produkt
  menge: number
  /** Positionen im jetzigen Setup, die dadurch frei werden. Leer: Es kommt etwas dazu. */
  ersetzt: string[]
  /** Warum dieses Teil mit muss, `null` beim Hauptteil */
  grund: string | null
}

export type Upgrade = {
  id: string
  titel: string
  /** Das Hauptteil zuerst */
  teile: UpgradeTeil[]
  preisCent: number
  /** So viele Punkte mehr hat das Setup danach */
  punkte: number
  /** Das jetzige Teil liegt unter dem, was für den Zweck mindestens nötig ist. */
  noetig: boolean
  nutzen: string[]
  hinweise: string[]
}

/**
 * Hier fehlt eine Angabe, deshalb gibt es dazu keinen Vorschlag. `chip` heißt: Zu diesem Modell haben wir keine Messwerte.
 * Ohne `name` ist das ganze Teil nicht eingetragen.
 */
export type Luecke = { kategorie: Kategorie; name: string | null; felder: string[] }
export type Upgrades = { upgrades: Upgrade[]; luecken: Luecke[] }

/** Weniger merkt man kaum, dafür lohnt kein Umbau. */
const MINDESTGEWINN = 3

/** `position` ist die Id im jetzigen Setup, `null` bei Neuem. */
type Stueck = { position: string | null; platz: Platz; produkt: Produkt; menge: number }
type Variante = { weg: Stueck[]; neu: Stueck[] }
type Gruppe = { id: string; titel: string; noetig?: boolean; varianten: Variante[] }

/** Hier verlassen wir uns nie auf Unbekanntes: Ein falscher Sockel macht den Kauf wertlos. */
const SICHER: Regel[] = ['sockel', 'ram-typ', 'ram-plaetze']
const HUELLE_REGELN = regelnZu(HUELLE as Kategorie[])
const KERN_REGELN = regelnZu(KATEGORIEN).filter((r) => !HUELLE_REGELN.includes(r))
/** Ohne sie lässt sich bei einem PC kaum etwas vorschlagen. */
const WICHTIG: Kategorie[] = ['cpu', 'mainboard', 'ram', 'ssd']
/** Teile, die man für sich allein tauscht */
const EINZELN: Partial<Record<Kategorie, string>> = {
  laptop: 'Neuer Laptop', monitor: 'Neuer Monitor', tisch: 'Neuer Tisch', stuhl: 'Neuer Stuhl', webcam: 'Neue Webcam', nas: 'Neues NAS', festplatte: 'Größere Festplatte',
}

export function findeUpgrades(bestand: Setup, wunsch: Antworten, welt: Welt, hoechstensCent = Infinity): Upgrades {
  const hat = (k: Kategorie) => bestand.positionen.some((p) => p.kategorie === k)
  // Eine SSD oder ein Kühler neben dem Laptop ist noch kein zweiter Rechner.
  const hatPc = hat('cpu') || hat('mainboard') || (!hat('laptop') && PC_TEILE.some(hat))
  const antworten: Antworten = {
    ...wunsch,
    umfang: [...new Set([...wunsch.umfang, 'betriebssystem' as const])],
    vorlieben: { ...wunsch.vorlieben, geraet: hat('laptop') && !hatPc ? 'laptop' : 'pc' },
  }
  const eingetragen = stuecke(bestand, antworten, welt)
  if (eingetragen.length === 0) return { upgrades: [], luecken: [] }

  const { bedarf, erlaubt } = machePlan(antworten, welt, [], plaetzeFuer(eingetragen, antworten))
  const schafft = bedarf.gaming && hoechsteFps(eingetragen, bedarf.gaming, welt.fps)
  const jetzt = schafft === null ? eingetragen : eingetragen.map((s) => hoechstensHz(s, schafft))
  const gewollteMonitore = arbeitsplatz(antworten)?.monitore ?? 1
  const punkte = (liste: Stueck[]) => punkteVon(liste, bedarf, welt.fps, gewollteMonitore)
  const vorher = punkte(jetzt)
  const huellen = huellensuche(jetzt, erlaubt)

  const bewertet = jetzt.map((s) => ({ s, felder: fehlendeAngaben(s, bedarf, welt.fps, hatPc) }))
  const unbekannt = new Map(bewertet.filter((x) => x.felder.length > 0).map((x) => [x.s, x.felder]))
  const gruppen = gruppenVon({ jetzt, erlaubt, bedarf, unbekannt, gewollteMonitore, hatPc, antworten })

  const upgrades = gruppen.flatMap((g): Upgrade[] => {
    let sieger: { wert: number; upgrade: () => Upgrade } | null = null
    for (const variante of g.varianten) {
      const huelle = huellen(variante)
      if (!huelle) continue
      const alle: Variante = { weg: [...variante.weg, ...huelle.weg], neu: [...variante.neu, ...huelle.neu] }
      const preisCent = alle.neu.reduce((s, x) => s + (x.produkt.preis?.cent ?? 0) * x.menge, 0)
      const gewinn = punkte(nach(jetzt, alle)) - vorher
      const kosten = (preisCent / 10_000) * PUNKTE_PRO_100_EURO
      if (preisCent > hoechstensCent || gewinn < 0 || (!g.noetig && (gewinn < MINDESTGEWINN || gewinn < kosten))) continue
      const wert = gewinn - kosten + alle.neu.reduce((s, x) => s + punkteWunsch(x.platz, x.produkt, bedarf), 0)
      if (!sieger || wert > sieger.wert) sieger = { wert, upgrade: () => beschreibe(g, alle, jetzt, preisCent, gewinn, bedarf, welt.fps, schafft) }
    }
    return sieger ? [sieger.upgrade()] : []
  })
  if (upgrades.some((u) => u.id === 'cpu' && u.teile.some((t) => t.kategorie === 'ram'))) {
    upgrades.find((u) => u.id === 'ram')?.hinweise.unshift('Willst du auch den neuen Prozessor, dann spar dir das hier: Dafür brauchst du ohnehin anderen Speicher.')
  }
  const jeEuro = (u: Upgrade) => u.punkte / u.preisCent
  return {
    upgrades: upgrades.toSorted((x, y) => Number(y.noetig) - Number(x.noetig) || jeEuro(y) - jeEuro(x)),
    luecken: [
      ...(hatPc ? WICHTIG.filter((k) => !hat(k)).map((kategorie) => ({ kategorie, name: null, felder: [] })) : []),
      ...[...unbekannt].map(([{ produkt: p }, felder]) => ({ kategorie: p.kategorie, name: `${p.hersteller} ${p.modell}`.trim(), felder })),
    ],
  }
}

/** Das jetzige Setup mit diesem Upgrade: Altes gilt als vorhanden, nur das Neue wird gekauft. */
export function upgradeAlsPlan(bestand: Setup, u: Upgrade, welt: Welt): Setup {
  const frei = u.teile.flatMap((t) => t.ersetzt)
  let plan: Setup = { ...leeresSetup('plan', u.titel), gaming: bestand.gaming }
  for (const p of bestand.positionen) {
    const bleiben = p.menge - (p.kategorie === 'monitor' ? frei.filter((id) => id === p.id).length : frei.includes(p.id) ? p.menge : 0)
    if (bleiben <= 0) continue
    plan = uebernimm(plan, p, welt)
    if (bleiben === p.menge) continue
    // Nur ein Teil davon bleibt. Diese Position darf dem jetzigen Setup nicht mehr folgen, sonst käme die alte Anzahl zurück.
    const id = freieId(p.kategorie, plan.positionen.map((x) => x.id))
    plan = { ...plan, positionen: plan.positionen.map((x) => (x.id === `habe-${p.id}` ? { ...x, id, menge: bleiben } : x)) }
  }
  for (const t of u.teile) {
    const vorher = new Set(plan.positionen.map((p) => p.id))
    plan = setze(plan, { kategorie: t.kategorie, teil: { art: 'katalog', produktId: t.produkt.id }, menge: t.menge }, welt)
    plan = { ...plan, positionen: plan.positionen.map((p) => (vorher.has(p.id) ? p : { ...p, begruendung: t.grund ?? u.nutzen[0] ?? null })) }
  }
  return plan
}

/* ---------- Das jetzige Setup ---------- */

function stuecke(bestand: Setup, a: Antworten, welt: Welt): Stueck[] {
  const alle = bestand.positionen.flatMap((p): Stueck[] => {
    const produkt = produktVon(p, welt)
    return produkt ? [{ position: p.id, platz: { id: p.id, kategorie: p.kategorie, menge: p.menge }, produkt, menge: p.menge }] : []
  })
  const hz = ({ produkt: p }: Stueck) => (p.kategorie === 'monitor' ? (p.daten.hz ?? 0) : 0)
  // Zwei gleiche Monitore müssen nicht beide gehen. Gespielt wird am schnellsten, die übrigen stehen daneben.
  const monitore = alle.filter((s) => s.produkt.kategorie === 'monitor').toSorted((x, y) => hz(y) - hz(x)).flatMap((s) => Array<Stueck>(s.menge).fill(s))
  return [
    ...alle.filter((s) => s.produkt.kategorie !== 'monitor'),
    ...monitore.map((s, i) => ({ ...s, platz: monitorPlatz(a, i === 0 ? 'monitor' : NEBENMONITOR), menge: 1 })),
  ]
}

/** Mehr Hertz, als der PC Bilder liefert, sieht niemand. Dann ist zuerst die Grafikkarte dran. */
const hoechstensHz = (s: Stueck, fps: number): Stueck => {
  const { monitor, id } = s.platz
  return monitor && id === 'monitor' ? { ...s, platz: { ...s.platz, monitor: { ...monitor, zielHz: Math.min(monitor.zielHz, Math.max(60, fps)) } } } : s
}

const monitorPlatz = (a: Antworten, id: string): Platz => ({ id, kategorie: 'monitor', menge: 1, monitor: monitorBedarf(a, id) })

/** Ein Platz je Kategorie, damit `machePlan` sagt, welche Produkte dort infrage kommen */
function plaetzeFuer(jetzt: Stueck[], a: Antworten): Platz[] {
  const hatNas = jetzt.some((s) => s.produkt.kategorie === 'nas')
  const platten = jetzt.reduce((s, x) => s + (x.produkt.kategorie === 'festplatte' ? x.menge : 0), 0)
  const kategorien: Kategorie[] = [...PC_TEILE, 'laptop', 'tisch', 'stuhl', 'webcam', ...(hatNas ? ['nas' as const] : [])]
  return [
    ...kategorien.map((k): Platz => ({ id: k, kategorie: k, menge: 1 })),
    monitorPlatz(a, 'monitor'), monitorPlatz(a, NEBENMONITOR),
    { id: 'festplatte', kategorie: 'festplatte', menge: platten },
  ]
}

function punkteVon(liste: Stueck[], b: Bedarf, fps: FpsTabellen, monitore: number): number {
  const [cpu, eingebaut] = [erstes(liste, 'cpu'), erstes(liste, 'grafikkarte')]
  // Für KI-Modelle zählt der Speicher nur auf Karten von NVIDIA.
  const karte = eingebaut && b.nurNvidia && !istNvidia(eingebaut) ? { ...eingebaut, daten: { ...eingebaut.daten, vramGb: 0 } } : eingebaut
  const alsEins = (k: 'ram' | 'ssd', gb: number | null) => leeresProdukt(k, 'gesamt', k === 'ram' ? { gbGesamt: gb || null } : { gb: gb || null })
  const einzeln = (p: Produkt | undefined, platz: Platz = { id: 'x', kategorie: 'ssd', menge: 1 }) => punkteEinzeln(platz, p ?? null, b)
  const platten = liste.flatMap((s) => (s.produkt.kategorie === 'festplatte' ? Array<Produkt>(s.menge).fill(s.produkt) : [])).map((p) => einzeln(p)).toSorted((x, y) => y - x)
  return [
    // Ohne Grafikkarte zählen Spiele gar nicht, statt einen Mittelwert zu raten.
    punkteKern({ cpu, karte, ram: alsEins('ram', gesamtGb(liste, 'ram')) as never, laptop: cpu ? undefined : erstes(liste, 'laptop') }, karte ? b : { ...b, gaming: null }, fps),
    einzeln(alsEins('ssd', gesamtGb(liste, 'ssd'))),
    // Der Spielemonitor zuerst, auch wenn er gerade erst dazukommt
    ...liste.filter((s) => s.platz.monitor).toSorted((x, y) => Number(y.platz.id === 'monitor') - Number(x.platz.id === 'monitor')).slice(0, monitore).map((s) => einzeln(s.produkt, s.platz)),
    ...(['tisch', 'stuhl', 'webcam', 'nas'] as const).map((k) => einzeln(erstes(liste, k))),
    ...platten.slice(0, b.server?.platten ?? 0),
  ].reduce((s, x) => s + x, 0)
}

/** Ohne diese Angaben wüssten wir nicht, ob etwas Neues überhaupt besser ist. */
function fehlendeAngaben({ produkt: p }: Stueck, b: Bedarf, fps: FpsTabellen, hatPc: boolean): string[] {
  const felder = (daten: Record<string, unknown>, ...namen: string[]) => namen.filter((n) => daten[n] === null)
  switch (p.kategorie) {
    case 'cpu': return b.gaming && !fps.prozessoren.some((c) => c.chip === p.daten.chip) ? ['chip'] : felder(p.daten, 'kerne')
    case 'grafikkarte':
      if (b.gaming && !fps.karten.some((k) => k.chip === p.daten.chip)) return ['chip']
      return b.zielVramGb > b.minVramGb ? felder(p.daten, 'vramGb') : []
    case 'ram': return felder(p.daten, 'gbGesamt')
    case 'ssd': return felder(p.daten, 'gb')
    case 'monitor': return felder(p.daten, 'hz', 'aufloesung')
    case 'laptop': return hatPc ? [] : felder(p.daten, 'kerne', 'ramGb', 'ssdGb', ...(b.minVramGb > 0 ? ['vramGb'] : []))
    case 'tisch': return felder(p.daten, 'breiteCm')
    case 'stuhl': return felder(p.daten, 'lordose', 'armlehnen')
    case 'webcam': return felder(p.daten, 'aufloesung')
    case 'nas': return b.server ? felder(p.daten, 'ramGb') : []
    case 'festplatte': return b.server ? felder(p.daten, 'gb') : []
    default: return []
  }
}

/* ---------- Was man tun könnte ---------- */

type Lage = {
  jetzt: Stueck[]; erlaubt: Record<string, (Produkt | null)[]>; bedarf: Bedarf; unbekannt: Map<Stueck, string[]>; gewollteMonitore: number; hatPc: boolean; antworten: Antworten
}

const nach = (jetzt: Stueck[], { weg, neu }: Variante) => [...jetzt.filter((s) => !weg.includes(s)), ...neu]
const kaufe = (produkt: Produkt, platz: Platz = { id: produkt.kategorie, kategorie: produkt.kategorie, menge: 1 }): Stueck => ({ position: null, platz, produkt, menge: 1 })

/** Passt das Neue zu allem? Warnungen und Unbekanntes sind nur im Zusammenspiel mit Altem erlaubt und werden dazugesagt. */
function geht(liste: Stueck[], regeln: Regel[], streng = false): boolean {
  const kategorien = (neu: boolean) => new Set(liste.filter((s) => (s.position === null) === neu).map((s) => s.produkt.kategorie))
  const [neue, alte] = [kategorien(true), kategorien(false)]
  return pruefe(liste, regeln).every((p) =>
    p.ergebnis === 'ok' || WEICH.includes(p.regel) || !p.betrifft.some((k) => neue.has(k)) ||
    (p.ergebnis !== 'fehler' && !(streng && p.ergebnis === 'warnung') && !SICHER.includes(p.regel) && p.betrifft.some((k) => alte.has(k))))
}

function gruppenVon({ jetzt, erlaubt, bedarf: b, unbekannt, gewollteMonitore, hatPc, antworten }: Lage): Gruppe[] {
  const von = (k: Kategorie) => jetzt.filter((s) => s.produkt.kategorie === k)
  const waren = (id: string) => (erlaubt[id] ?? []).filter((p) => p !== null)
  const bekannt = (k: Kategorie) => von(k).every((s) => !unbekannt.has(s))
  const ohneMesswerte = (k: Kategorie) => von(k).some((s) => unbekannt.get(s)?.includes('chip'))
  const gruppen: Gruppe[] = []

  const [cpu] = von('cpu')
  const [karte] = von('grafikkarte')
  const [board] = von('mainboard')
  const ram = von('ram')

  const ohneBild = pruefe(jetzt, ['bildausgabe']).some((p) => p.ergebnis === 'fehler')
  if (cpu && (b.grafikkarteNoetig || ohneBild) && bekannt('grafikkarte') && !(b.gaming && ohneMesswerte('cpu'))) {
    const reichtNicht = !karte || (b.nurNvidia && !istNvidia(karte.produkt)) ||
      // Beim Spielen entscheiden die FPS, nicht die Größe des Speichers.
      (b.zielVramGb > b.minVramGb && karte.produkt.kategorie === 'grafikkarte' && (karte.produkt.daten.vramGb ?? 0) < b.minVramGb)
    gruppen.push({ id: 'grafikkarte', titel: 'Neue Grafikkarte', noetig: reichtNicht, varianten: waren('grafikkarte').map((p) => ({ weg: karte ? [karte] : [], neu: [kaufe(p)] })) })
  }
  if (cpu && board && ram.length > 0 && bekannt('cpu') && bekannt('ram') && !(b.gaming && ohneMesswerte('grafikkarte'))) {
    const kerne = cpu.produkt.kategorie === 'cpu' ? (cpu.produkt.daten.kerne ?? 0) : 0
    gruppen.push({ id: 'cpu', titel: 'Neuer Prozessor', noetig: !b.gaming && kerne < b.cpu.minKerne, varianten: waren('cpu').flatMap((p) => plattform(jetzt, cpu, board, ram, p, waren)) })
  }
  if (board && ram.length > 0 && bekannt('ram')) {
    // Für einfache Aufgaben genügen zur Not 8 GB, so wie beim Laptop.
    const mindestens = b.ramGb.ziel <= 16 ? 8 : b.ramGb.min
    gruppen.push({
      id: 'ram', titel: 'Mehr Arbeitsspeicher', noetig: (gesamtGb(jetzt, 'ram') ?? 0) < mindestens,
      varianten: waren('ram').flatMap((p) => [{ weg: [], neu: [kaufe(p)] }, { weg: ram, neu: [kaufe(p)] }]),
    })
  }
  if (hatPc && von('ssd').length > 0 && bekannt('ssd')) {
    gruppen.push({ id: 'ssd', titel: 'Mehr Speicherplatz', varianten: waren('ssd').flatMap((p) => [{ weg: [], neu: [kaufe(p)] }, ...von('ssd').map((s) => ({ weg: [s], neu: [kaufe(p)] }))]) })
  }

  const gezaehlt = new Map<Kategorie, number>()
  for (const s of jetzt) {
    const k = s.produkt.kategorie
    const titel = EINZELN[k]
    const nummer = (gezaehlt.get(k) ?? 0) + 1
    gezaehlt.set(k, nummer)
    if (!titel || unbekannt.has(s) || (k === 'laptop' && hatPc) || (k === 'monitor' && nummer > gewollteMonitore)) continue
    gruppen.push({
      id: nummer > 1 ? `${k}-${nummer}` : k, titel, noetig: s.produkt.kategorie === 'laptop' && laptopZuSchwach(s.produkt, b),
      varianten: waren(k === 'monitor' ? s.platz.id : k).map((p) => ({ weg: [s], neu: [{ ...kaufe(p, { ...s.platz, id: s.platz.id }), menge: s.menge }] })),
    })
  }

  const monitore = von('monitor').length
  if (monitore > 0 && monitore < gewollteMonitore) {
    gruppen.push({ id: 'monitor-dazu', titel: 'Noch ein Monitor', varianten: waren(NEBENMONITOR).map((p) => ({ weg: [], neu: [kaufe(p, monitorPlatz(antworten, NEBENMONITOR))] })) })
  }
  const platten = von('festplatte').reduce((s, x) => s + x.menge, 0)
  if (b.server && platten > 0 && platten < b.server.platten) {
    gruppen.push({ id: 'festplatte-dazu', titel: 'Zweite Festplatte', varianten: waren('festplatte').map((p) => ({ weg: [], neu: [kaufe(p)] })) })
  }
  return gruppen
}

/** Ein neuer Prozessor, und wenn er nicht passt, ein Mainboard dazu, und wenn das andere Riegel braucht, auch die. */
function plattform(jetzt: Stueck[], cpu: Stueck, board: Stueck, ram: Stueck[], neu: Produkt, waren: (id: string) => Produkt[]): Variante[] {
  const nurCpu: Variante = { weg: [cpu], neu: [kaufe(neu)] }
  if (geht(nach(jetzt, nurCpu), SICHER)) return [nurCpu]
  return waren('mainboard').flatMap((b) => {
    const mitBoard: Variante = { weg: [cpu, board], neu: [kaufe(neu), kaufe(b)] }
    if (!geht(nach(jetzt, mitBoard), ['sockel'])) return []
    if (geht(nach(jetzt, mitBoard), SICHER)) return [mitBoard]
    return waren('ram').map((r) => ({ weg: [...mitBoard.weg, ...ram], neu: [...mitBoard.neu, kaufe(r)] }))
  })
}

const laptopZuSchwach = ({ daten: d }: Extract<Produkt, { kategorie: 'laptop' }>, b: Bedarf) =>
  (d.kerne ?? 0) < b.cpu.minKerne || (d.ramGb ?? 0) < b.ramGb.min || (d.ssdGb ?? 0) < b.ssdGb.min || (d.vramGb ?? 0) < b.minVramGb

/**
 * Sucht zu einer Änderung, was an Kühler, Gehäuse und Netzteil mitwechseln muss, so billig wie möglich. `null`: Es geht gar nicht.
 * Was das jetzige Setup schon hat, bleibt, solange es ohne Fehler und Warnung passt.
 */
function huellensuche(jetzt: Stueck[], erlaubt: Lage['erlaubt']) {
  const merker = new Map<string, Variante | null>()
  const alt = Object.fromEntries(HUELLE.map((k) => [k, jetzt.find((s) => s.produkt.kategorie === k) ?? null]))
  const kosten = (wahl: Record<string, Produkt | null>) => HUELLE.reduce((s, k) => s + (wahl[k] && wahl[k] !== alt[k]?.produkt ? (wahl[k].preis?.cent ?? 0) : 0), 0)
  // Ein nicht eingetragenes Netzteil oder Gehäuse ersetzen wir nicht, wir wissen ja nichts davon.
  const optionen = (k: string) => [alt[k]?.produkt ?? null, ...(alt[k] || k === 'kuehler' ? (erlaubt[k] ?? []).filter((p) => p !== null) : [])]
  const wahlen = [...kombinationen(HUELLE, optionen)].toSorted((x, y) => kosten(x) - kosten(y))

  return (v: Variante): Variante | null => {
    const liste = nach(jetzt, v)
    if (!geht(liste, KERN_REGELN)) return null
    if (geht(liste, HUELLE_REGELN, true)) return { weg: [], neu: [] }
    const schluessel = (['cpu', 'grafikkarte', 'mainboard'] as const).map((k) => liste.find((s) => s.produkt.kategorie === k)).map((s) => `${s?.position}/${s?.produkt.id}`).join('|')
    if (!merker.has(schluessel)) {
      const mit = (wahl: Record<string, Produkt | null>): Variante => {
        const getauscht = HUELLE.filter((k) => wahl[k] !== (alt[k]?.produkt ?? null))
        return { weg: getauscht.flatMap((k) => alt[k] ?? []), neu: getauscht.flatMap((k) => (wahl[k] ? [kaufe(wahl[k])] : [])) }
      }
      merker.set(schluessel, wahlen.map(mit).find((h) => geht([...liste.filter((s) => !h.weg.includes(s)), ...h.neu], HUELLE_REGELN, true)) ?? null)
    }
    return merker.get(schluessel)!
  }
}

/* ---------- Beschreiben ---------- */

function beschreibe(g: Gruppe, v: Variante, jetzt: Stueck[], preisCent: number, punkte: number, b: Bedarf, fps: FpsTabellen, schafft: number | null): Upgrade {
  const danach = nach(jetzt, v)
  const [haupt] = v.neu as [Stueck]
  const alteZu = (k: Kategorie) => v.weg.filter((s) => s.produkt.kategorie === k)
  const alt = alteZu(haupt.produkt.kategorie)[0]?.produkt ?? null
  const teile = v.neu.map((s): UpgradeTeil => {
    const k = s.produkt.kategorie
    return { kategorie: k, produkt: s.produkt, menge: s.menge, ersetzt: alteZu(k).flatMap((a) => a.position ?? []), grund: s === haupt ? null : warumMit(s, alteZu(k), danach) }
  })
  return {
    id: g.id, titel: g.titel, teile, preisCent, punkte, noetig: g.noetig ?? false,
    nutzen: nutzenVon(jetzt, danach, alt, haupt.produkt, haupt.platz, b, fps),
    hinweise: [wenigerScharf(alt, haupt.produkt), b.gaming && fpsUndHertz(alt, haupt, danach, b.gaming, fps, schafft), ...hinweiseZu(v, danach)].filter((h) => typeof h === 'string'),
  }
}

const stoert = (p: Pruefung, k: Kategorie) => p.ergebnis !== 'ok' && !WEICH.includes(p.regel) && p.betrifft.includes(k)

/** Was wäre, wenn das alte Teil bliebe? Das ist der Grund für das neue. */
function warumMit(neu: Stueck, alte: Stueck[], danach: Stueck[]): string {
  const k = neu.produkt.kategorie
  const probleme = pruefe([...danach.filter((s) => s !== neu), ...alte]).filter((p) => stoert(p, k))
  const schlimmstes = probleme.find((p) => p.ergebnis === 'fehler') ?? probleme.find((p) => p.ergebnis === 'warnung') ?? probleme[0]
  return schlimmstes?.erklaerung ?? 'Das jetzige passt nicht zu den neuen Teilen.'
}

/** Monitor und PC müssen beide mitkommen, damit man etwas davon hat. */
function fpsUndHertz(alt: Produkt | null, { produkt: neu, platz }: Stueck, danach: Stueck[], g: Gaming, fps: FpsTabellen, schafft: number | null): string | false {
  if (neu.kategorie === 'monitor') {
    const vorher = alt?.kategorie === 'monitor' ? alt.daten.hz : null
    return platz.id === 'monitor' && schafft === null && vorher !== null && vorher < g.zielFps && (neu.daten.hz ?? 0) > vorher &&
      'Mehr Hertz bringen nur etwas, wenn dein Rechner auch so viele FPS schafft. Das können wir hier nicht abschätzen.'
  }
  if (neu.kategorie !== 'grafikkarte' && neu.kategorie !== 'cpu') return false
  const monitor = danach.find((s) => s.platz.id === 'monitor')?.produkt
  const hz = monitor?.kategorie === 'monitor' ? monitor.daten.hz : null
  return hz !== null && (hoechsteFps(danach, g, fps) ?? 0) > hz && hz < g.zielFps &&
    `Dein Monitor zeigt höchstens ${hz} Bilder pro Sekunde. Mehr FPS siehst du erst mit einem schnelleren.`
}

function hinweiseZu(v: Variante, danach: Stueck[]): string[] {
  const neue = v.neu.map((s) => s.produkt.kategorie)
  const offen = pruefe(danach).filter((p) => p.ergebnis !== 'ok' && p.betrifft.some((k) => neue.includes(k))).map((p) => p.erklaerung)
  const da = (k: Kategorie) => danach.some((s) => s.produkt.kategorie === k)
  const karte = v.neu.find((s) => s.produkt.kategorie === 'grafikkarte')?.produkt
  const daten = karte?.kategorie === 'grafikkarte' ? karte.daten : null
  return [
    ...offen,
    ...(daten?.netzteilMinW && !da('netzteil') ? [`Dein Netzteil ist nicht eingetragen. Für diese Karte empfiehlt der Hersteller mindestens ${daten.netzteilMinW} W.`] : []),
    ...(daten?.laengeMm && !da('gehaeuse') ? [`Dein Gehäuse ist nicht eingetragen. Miss nach, ob ${daten.laengeMm} mm Platz für die Karte sind.`] : []),
    ...(neue.includes('ssd') && !da('mainboard') ? ['Dein Mainboard ist nicht eingetragen. Schau nach, ob dort noch ein M.2-Platz frei ist.'] : []),
    ...(neue.includes('ram') && danach.filter((s) => s.produkt.kategorie === 'ram').length > 1 ? ['Verschiedene Riegel laufen meist zusammen, versprechen kann das niemand. Achte darauf, dass du sie zurückgeben kannst.'] : []),
  ]
}
