import { artenFuer, monitorBedarf, type Platz } from '../bedarf'
import { begruende } from '../begruendung'
import { schaetzeFps } from '../fps'
import { kostenVon } from '../kauf/kosten'
import { pruefe, regelnZu, type Teil } from '../kompatibilitaet'
import { KATEGORIEN, zahl, type Antworten, type Gaming, type Position, type Produkt, type ProduktVon, type Setup } from '../modell'
import { festeAus, produktVon } from './feste'
import { SICHTBAR } from './punkte'
import { artVon, leistung, machePlan, passt, tascheMoeglich, teileDer, wunschPunkte, type Plan } from './suche'
import type { Belegung, Bewertung, SpielErgebnis, Welt, Wunsch } from './typen'

/**
 * Der Plan zu einem Setup, wie es gerade dasteht: Freie Plätze sind genau die Teile, die sich noch tauschen lassen.
 * Entferntes hat keinen Platz mehr und kommt deshalb nicht zurück. Nur ein Kühler darf dazukommen, wenn ihn eine CPU braucht.
 */
export function planVon(setup: Setup, antworten: Antworten, welt: Welt): { plan: Plan; belegung: Belegung } {
  const feste = festeAus(setup)
  const frei = setup.positionen.filter((p) => !feste.includes(p))
  const plaetze = frei.map((position): Platz => {
    const { id, kategorie, menge } = position
    const arten = artenFuer(antworten, kategorie)
    const produkt = produktVon(position, welt)
    const art = produkt && artVon(produkt)
    return {
      id, kategorie, menge,
      ...(kategorie === 'monitor' && { monitor: monitorBedarf(antworten, id) }),
      // Ein Switch wird nur gegen einen anderen Switch getauscht, auch wenn der Assistent Router plant.
      ...(art ? { arten: arten?.includes(art) ? arten : [art] } : arten && { arten }),
    }
  })
  const hat = (k: Position['kategorie']) => setup.positionen.some((p) => p.kategorie === k)
  if (hat('cpu') && !hat('kuehler')) plaetze.push({ id: 'kuehler', kategorie: 'kuehler', menge: 1 })
  const plan = machePlan(antworten, welt, feste, plaetze)
  const belegung = Object.fromEntries(plaetze.map(({ id }) => {
    const position = frei.find((p) => p.id === id)
    return [id, position ? produktVon(position, welt) : null]
  }))
  return { plan, belegung }
}

const grundFuer = (plan: Plan, b: Belegung, platz: Platz) => {
  const produkt = b[platz.id]
  return produkt ? begruende(produkt, { platz, bedarf: plan.bedarf, teile: teileDer(plan, b), fps: plan.welt.fps }) : null
}

export function alsSetup(plan: Plan, b: Belegung, antworten: Antworten, vorher?: Setup): Setup {
  const neue = plan.bedarf.plaetze.flatMap((platz): Position[] => {
    const produkt = b[platz.id]
    if (!produkt) return []
    const alt = vorher?.positionen.find((p) => p.id === platz.id)
    // Ein selbst eingetragenes Teil steht in keinem Katalog, es muss als solches erhalten bleiben.
    const teil = alt?.teil.art === 'eigen' && alt.teil.produkt === produkt ? alt.teil : { art: 'katalog' as const, produktId: produkt.id }
    return [{ id: platz.id, kategorie: platz.kategorie, menge: platz.menge, teil, status: 'will', fixiert: false, begruendung: grundFuer(plan, b, platz), ...(alt?.privat && produktVon(alt, plan.welt) === produkt && { privat: alt.privat }) }]
  })
  return {
    version: 1,
    id: vorher?.id ?? 'plan',
    name: vorher?.name ?? 'Mein Plan',
    budgetCent: vorher ? vorher.budgetCent : antworten.budgetCent,
    gaming: vorher ? vorher.gaming : antworten.zwecke.includes('gaming') ? antworten.gaming : null,
    antworten,
    positionen: geordnet([...neue, ...plan.feste]),
  }
}

/** Immer dieselbe Reihenfolge, egal wann ein Teil dazukam */
export const geordnet = (positionen: Position[]) =>
  positionen.toSorted((x, y) => KATEGORIEN.indexOf(x.kategorie) - KATEGORIEN.indexOf(y.kategorie))

/** Begründungen nennen auch andere Teile, z. B. den Verbrauch der Grafikkarte. Nach jedem Tausch werden sie deshalb neu geschrieben. */
export function frischeBegruendungen(setup: Setup, welt: Welt): Setup {
  if (!setup.antworten) return setup
  const { plan, belegung } = planVon(setup, setup.antworten, welt)
  return {
    ...setup,
    positionen: setup.positionen.map((p) => {
      const platz = plan.bedarf.plaetze.find((x) => x.id === p.id)
      return platz ? { ...p, begruendung: grundFuer(plan, belegung, platz) } : p
    }),
  }
}

function spielErgebnisse(teile: Teil[], g: Gaming | null, welt: Welt): SpielErgebnis[] {
  if (!g) return []
  let karte: string | null = null
  let prozessor: string | null = null
  for (const { produkt: p } of teile) {
    if (p.kategorie === 'grafikkarte') karte ??= p.daten.chip
    if (p.kategorie === 'cpu') prozessor ??= p.daten.chip
  }
  // Ohne geplanten oder vorhandenen PC (z. B. nur ein Monitor) gibt es nichts zu schätzen.
  if (!teile.some((t) => t.produkt.kategorie === 'grafikkarte' || t.produkt.kategorie === 'cpu')) return []
  return g.spiele.map((spiel) => {
    const schaetzung = schaetzeFps({ spiel, aufloesung: g.aufloesung, grafik: g.grafik, karte, prozessor }, welt.fps)
    if (schaetzung.art === 'keine') return { spiel, schaetzung, ziel: null }
    const ziel = schaetzung.von >= g.zielFps ? 'erreicht' : schaetzung.bis >= g.zielFps ? 'moeglich' : 'verfehlt'
    return { spiel, schaetzung, ziel }
  })
}

function gehaeuseGroesse(gewaehlt: ProduktVon<'gehaeuse'>, belegung: Belegung, plan: Plan): Wunsch {
  const liter = gewaehlt.daten.volumenL!
  const kleinstes = (plan.erlaubt.gehaeuse ?? [])
    .filter((p): p is ProduktVon<'gehaeuse'> => p?.kategorie === 'gehaeuse' && (p.daten.volumenL ?? Infinity) < liter)
    .toSorted((x, y) => x.daten.volumenL! - y.daten.volumenL!)[0]
  if (!kleinstes) return { erfuellt: true, text: `Das Gehäuse ist mit ${liter} Litern das kleinste in unserem Katalog.` }
  const name = `${kleinstes.hersteller} ${kleinstes.modell} (${kleinstes.daten.volumenL} Liter)`
  const mitKleinem = { ...belegung, gehaeuse: kleinstes }
  const grund = !passt(plan, mitKleinem)
    ? pruefe(teileDer(plan, mitKleinem), regelnZu(['gehaeuse'])).some((p) => p.ergebnis === 'fehler')
      ? 'dort passen die Teile nicht hinein'
      : 'ob alles hineinpasst, lässt sich nicht prüfen, weil der Hersteller nicht alle Maße nennt'
    : kleinstes.rgb && plan.bedarf.wuensche.rgb === 'nein'
      ? 'es hat aber RGB-Beleuchtung, die du nicht willst'
      : 'es passt aber schlechter zu deinen anderen Wünschen oder zum Budget'
  return { erfuellt: false, text: `Das Gehäuse hat ${liter} Liter. Kleiner wäre das ${name}, ${grund}.` }
}

/** `neue` sind die Teile, die noch gekauft werden. Was schon da ist, hat niemand nach diesen Wünschen ausgesucht. */
function wuensche(neue: Produkt[], belegung: Belegung, plan: Plan, umfang: Antworten['umfang']): Wunsch[] {
  const teile = teileDer(plan, belegung).map((t) => t.produkt)
  const laptopZoll = teile.find((p) => p.kategorie === 'laptop')?.daten.zoll
  const hatTasche = teile.some((p) => p.kategorie === 'tasche')
  const w = plan.bedarf.wuensche
  const liste: Wunsch[] = []
  if (neue.length === 0) return liste

  if (umfang.includes('tasche') && laptopZoll && !hatTasche && !tascheMoeglich(plan.welt, laptopZoll)) {
    liste.push({ erfuellt: false, text: `Für einen Laptop mit ${zahl(laptopZoll)} Zoll haben wir keine passende Tasche im Katalog.` })
  }

  if (w.farbe !== 'egal') {
    const sichtbar = neue.filter((p) => SICHTBAR.includes(p.kategorie))
    const andere = sichtbar.filter((p) => p.farbe !== w.farbe)
    const namen = [...new Set(andere.map((p) => `${p.modell} (${p.farbe ?? 'Farbe nicht angegeben'})`))].join(', ')
    liste.push(andere.length === 0
      ? { erfuellt: true, text: `Alle sichtbaren Teile sind ${w.farbe}.` }
      : { erfuellt: false, text: `Nicht alles ist ${w.farbe}: ${namen}.` })
  }
  if (w.rgb !== 'egal') {
    const bunt = neue.filter((p) => p.rgb).map((p) => p.modell)
    if (w.rgb === 'ja') liste.push(bunt.length ? { erfuellt: true, text: `Mit RGB-Beleuchtung: ${bunt.join(', ')}.` } : { erfuellt: false, text: 'Kein Teil hat RGB-Beleuchtung.' })
    else liste.push(bunt.length ? { erfuellt: false, text: `Diese Teile haben RGB-Beleuchtung: ${bunt.join(', ')}. Meist lässt sie sich abschalten.` } : { erfuellt: true, text: 'Bei keinem Teil ist RGB-Beleuchtung angegeben.' })
  }
  const hatPc = neue.some((p) => p.kategorie === 'cpu' || p.kategorie === 'gehaeuse')
  if (w.leise && hatPc) {
    const kuehler = neue.find((p) => p.kategorie === 'kuehler')
    liste.push(kuehler
      ? { erfuellt: true, text: `Leise: Mit dem ${kuehler.modell} ist ein großer Kühler dabei, der langsamer drehen kann als ein kleiner. Gemessene Lautstärken fehlen in unseren Daten.` }
      : { erfuellt: false, text: 'Leise: Für einen größeren, leiseren Kühler war kein Platz im Budget.' })
  }
  const gehaeuse = neue.find((p) => p.kategorie === 'gehaeuse')
  // Ein selbst gewähltes Gehäuse braucht keinen Gegenvorschlag.
  if (w.klein && gehaeuse?.kategorie === 'gehaeuse' && gehaeuse.daten.volumenL && belegung.gehaeuse === gehaeuse) liste.push(gehaeuseGroesse(gehaeuse, belegung, plan))
  return liste
}

/** Rechnet alles neu, was sich aus den Teilen eines Setups ergibt. */
export function bewerte(setup: Setup, welt: Welt): Bewertung {
  const paare = setup.positionen.flatMap((position) => {
    const produkt = produktVon(position, welt)
    return produkt ? [{ position, produkt }] : []
  })
  const teile = paare.map(({ position, produkt }): Teil => ({ produkt, menge: position.menge }))
  const zuZahlen = paare.filter(({ position }) => position.status !== 'habe')
  const preisCent = zuZahlen.reduce((s, { position, produkt }) => s + (kostenVon(position, produkt) ?? 0), 0)
  const basis = {
    preisCent,
    restCent: setup.budgetCent === null ? null : setup.budgetCent - preisCent,
    ohnePreis: zuZahlen.filter(({ position, produkt }) => kostenVon(position, produkt) === null).map(({ produkt }) => produkt.modell),
    pruefungen: pruefe(teile),
    fps: spielErgebnisse(teile, setup.gaming, welt),
  }
  if (!setup.antworten) return { ...basis, wuensche: [], nutzen: 0 }

  const { plan, belegung } = planVon(setup, setup.antworten, welt)
  return {
    ...basis,
    wuensche: wuensche(zuZahlen.map((x) => x.produkt), belegung, plan, setup.antworten.umfang),
    nutzen: leistung(plan, belegung) + wunschPunkte(plan, belegung),
  }
}
