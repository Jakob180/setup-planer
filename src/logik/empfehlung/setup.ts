import { begruende } from '../begruendung'
import { schaetzeFps } from '../fps'
import { pruefe, type Teil } from '../kompatibilitaet'
import type { Antworten, Position, Produkt, ProduktVon, Setup } from '../modell'
import { SICHTBAR } from './punkte'
import { leistung, machePlan, passt, teileDer, wunschPunkte, type Plan } from './suche'
import type { Belegung, Bewertung, SpielErgebnis, Welt, Wunsch } from './typen'

export function produktVon(position: Position, welt: Welt): Produkt | null {
  const { teil } = position
  return teil.art === 'eigen' ? teil.produkt : (welt.katalog.find((p) => p.id === teil.produktId) ?? null)
}

export function belegungAus(setup: Setup, plan: Plan): Belegung {
  return Object.fromEntries(
    plan.bedarf.plaetze.map(({ id }) => {
      const position = setup.positionen.find((p) => p.id === id)
      return [id, position ? produktVon(position, plan.welt) : null]
    }),
  )
}

export function alsSetup(plan: Plan, b: Belegung, antworten: Antworten, vorher?: Setup): Setup {
  const teile = teileDer(plan, b)
  const neue = plan.bedarf.plaetze.flatMap((platz): Position[] => {
    const produkt = b[platz.id]
    const alt = vorher?.positionen.find((p) => p.id === platz.id)
    if (alt?.fixiert) return [alt]
    if (!produkt) return []
    return [{
      id: platz.id,
      kategorie: platz.kategorie,
      menge: platz.menge,
      teil: { art: 'katalog', produktId: produkt.id },
      status: 'will',
      fixiert: false,
      begruendung: begruende(produkt, { platz, bedarf: plan.bedarf, teile, fps: plan.welt.fps }),
    }]
  })
  const eigene = plan.vorhanden.map((produkt, i): Position => ({
    id: `habe-${produkt.kategorie}-${i + 1}`,
    kategorie: produkt.kategorie,
    menge: 1,
    teil: { art: 'eigen', produkt },
    status: 'habe',
    fixiert: true,
    begruendung: 'Hast du schon, dafür fällt nichts an.',
  }))
  return {
    version: 1,
    id: vorher?.id ?? 'entwurf',
    name: vorher?.name ?? 'Mein Setup',
    budgetCent: antworten.budgetCent,
    antworten,
    positionen: [...neue, ...eigene],
  }
}

function spielErgebnisse(teile: Teil[], antworten: Antworten, welt: Welt): SpielErgebnis[] {
  const g = antworten.zwecke.includes('gaming') ? antworten.gaming : null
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
  const grund = !passt(plan, { ...belegung, gehaeuse: kleinstes })
    ? 'dort passen die Teile nicht hinein'
    : kleinstes.rgb && plan.bedarf.wuensche.rgb === 'nein'
      ? 'es hat aber RGB-Beleuchtung, die du nicht willst'
      : 'es passt aber schlechter zu deinen anderen Wünschen oder zum Budget'
  return { erfuellt: false, text: `Das Gehäuse hat ${liter} Liter. Kleiner wäre das ${name}, ${grund}.` }
}

function wuensche(teile: Teil[], belegung: Belegung, plan: Plan): Wunsch[] {
  const w = plan.bedarf.wuensche
  const neue = teile.map((t) => t.produkt).filter((p) => p.preis)
  const liste: Wunsch[] = []
  if (neue.length === 0) return liste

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
  if (w.klein && gehaeuse?.kategorie === 'gehaeuse' && gehaeuse.daten.volumenL) liste.push(gehaeuseGroesse(gehaeuse, belegung, plan))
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
  const preisCent = zuZahlen.reduce((s, { position, produkt }) => s + (produkt.preis?.cent ?? 0) * position.menge, 0)
  const basis = {
    preisCent,
    restCent: setup.budgetCent - preisCent,
    ohnePreis: zuZahlen.filter(({ produkt }) => !produkt.preis).map(({ produkt }) => produkt.modell),
    pruefungen: pruefe(teile),
  }
  if (!setup.antworten) return { ...basis, fps: [], wuensche: [], nutzen: 0 }

  const plan = machePlan(setup.antworten, welt)
  const belegung = belegungAus(setup, plan)
  return {
    ...basis,
    fps: spielErgebnisse(teile, setup.antworten, welt),
    wuensche: wuensche(teile, belegung, plan),
    nutzen: leistung(plan, belegung) + wunschPunkte(plan, belegung),
  }
}
