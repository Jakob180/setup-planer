import { AUFLOESUNGEN, GRAFIKSTUFEN, type Aufloesung, type Grafikstufe, type Spiel } from '../modell'
import type { FpsTabellen, Messung } from './tabellen'

export { fpsTabellenSchema, type FpsTabellen, type Messung } from './tabellen'

/**
 * Grundidee: Die langsamste Stelle bestimmt die FPS. Das ist entweder die Grafikkarte,
 * der Prozessor oder ein Limit im Spiel. Der ganze Rechenweg steht in docs/fps-schaetzung.md.
 */

export type FpsAnfrage = {
  spiel: Spiel
  aufloesung: Aufloesung
  grafik: Grafikstufe
  /** Chip-Schlüssel wie "rtx-5060"; `null`, wenn unbekannt */
  karte: string | null
  prozessor: string | null
}

export type Schaetzung = {
  /**
   * gemessen: genau diese Karte mit diesen Einstellungen.
   * umgerechnet: andere Karte, gleiche Einstellungen.
   * rahmen: nur Messungen mit anderen Einstellungen, deshalb ein breiter Bereich.
   */
  art: 'gemessen' | 'umgerechnet' | 'rahmen'
  von: number
  bis: number
  /** Nur für Vergleiche im Programm. Angezeigt wird immer der Bereich. */
  richtwert: number
  begrenztDurch: 'grafikkarte' | 'prozessor' | 'spiel'
  quellen: string[]
}
export type KeineSchaetzung =
  | { art: 'keine'; grund: 'spiel' | 'grafikkarte' }
  /** Ohne Prozessor wissen wir nur, was die Karte höchstens schafft, und auch das nicht immer. */
  | { art: 'keine'; grund: 'prozessor'; hoechstens: number | null }

const STREUUNG = { gemessen: 0.1, umgerechnet: 0.2, weitWeg: 0.3 }

const abrunden = (x: number) => Math.max(1, Math.floor(Math.round(x) / 5) * 5)
const aufrunden = (x: number) => Math.ceil(Math.round(x) / 5) * 5

/** Gemessene Grenze oder, wenn es keine gibt, umgerechnet: am liebsten von einem verwandten Prozessor, sonst vom schnellsten. */
function prozessorGrenze(cpu: FpsTabellen['prozessoren'][number], spiel: Spiel, t: FpsTabellen): number | null {
  const bekannt = cpu.grenzen[spiel] ?? cpu.umgerechnet?.[spiel]
  if (bekannt) return bekannt
  const verwandt = t.prozessoren.find((p) => p.chip === cpu.vergleich)
  if (verwandt) {
    const grenze = prozessorGrenze(verwandt, spiel, t)
    return grenze && (grenze * cpu.index) / verwandt.index
  }
  const schnellster = t.prozessoren.find((p) => p.index === 100)?.grenzen[spiel]
  if (!schnellster) return null
  // Umgerechnete Werte dürfen nie über der Messung eines stärkeren Prozessors liegen.
  const staerkere = t.prozessoren.flatMap((p) => (p.index > cpu.index ? (p.grenzen[spiel] ?? []) : []))
  return Math.min((schnellster * cpu.index) / 100, ...staerkere)
}

export function schaetzeFps(a: FpsAnfrage, t: FpsTabellen): Schaetzung | KeineSchaetzung {
  const karte = t.karten.find((k) => k.chip === a.karte)
  if (!karte) return { art: 'keine', grund: 'grafikkarte' }

  /** Wie viel schneller ist die gesuchte Karte als die gemessene? */
  const faktor = (m: Messung) => {
    const gemessen = t.karten.find((k) => k.chip === m.chip)
    return gemessen ? karte[m.aufloesung] / gemessen[m.aufloesung] : null
  }
  const messungen = t.messungen.flatMap((m) => {
    const f = m.spiel === a.spiel ? faktor(m) : null
    return f === null ? [] : [{ ...m, faktor: f }]
  })
  const schwere = (m: Messung) => ({
    aufloesung: AUFLOESUNGEN.indexOf(m.aufloesung) - AUFLOESUNGEN.indexOf(a.aufloesung),
    grafik: GRAFIKSTUFEN.indexOf(m.grafik) - GRAFIKSTUFEN.indexOf(a.grafik),
  })

  // 1. Was schafft die Grafikkarte?
  let art: Schaetzung['art']
  let richtwert: number
  let von: number
  let bis: number
  const quellen = new Set<string>()

  const genau = messungen
    .filter((m) => m.art === 'messwert' && m.aufloesung === a.aufloesung && m.grafik === a.grafik)
    .toSorted((x, y) => Math.abs(Math.log(x.faktor)) - Math.abs(Math.log(y.faktor)))[0]

  if (genau) {
    art = genau.chip === karte.chip ? 'gemessen' : 'umgerechnet'
    const weitWeg = genau.faktor < 0.5 || genau.faktor > 2
    const streuung = art === 'gemessen' ? STREUUNG.gemessen : weitWeg ? STREUUNG.weitWeg : STREUUNG.umgerechnet
    // Umgerechnete Werte dürfen nie über der Messung einer stärkeren Karte liegen: Dort bremst dann schon der Prozessor.
    const staerkere = messungen
      .filter((m) => m.art === 'messwert' && m.aufloesung === a.aufloesung && m.grafik === a.grafik && m.faktor < 1)
      .map((m) => m.fps)
    richtwert = Math.min(genau.fps * genau.faktor, ...staerkere)
    von = richtwert * (1 - streuung)
    bis = richtwert * (1 + streuung)
    quellen.add(genau.quelle)
  } else {
    // Gleich schwere oder schwerere Einstellungen geben eine sichere Untergrenze.
    const unten = messungen
      .filter((m) => schwere(m).aufloesung >= 0 && schwere(m).grafik >= 0)
      .map((m) => ({ ...m, wert: m.fps * (m.art === 'mindestens' ? Math.min(1, m.faktor) : m.faktor) }))
      .toSorted((x, y) => y.wert - x.wert)[0]
    if (!unten) return { art: 'keine', grund: 'spiel' }
    // Leichtere Einstellungen geben eine Obergrenze.
    const oben = messungen
      .filter((m) => m.art === 'messwert' && schwere(m).aufloesung <= 0 && schwere(m).grafik <= 0)
      .map((m) => ({ ...m, wert: m.fps * m.faktor * (1 + STREUUNG.umgerechnet) }))
      .toSorted((x, y) => x.wert - y.wert)[0]
    art = 'rahmen'
    richtwert = unten.wert
    von = unten.wert * (1 - (unten.chip === karte.chip ? STREUUNG.gemessen : STREUUNG.umgerechnet))
    bis = Math.max(oben?.wert ?? Infinity, richtwert * (1 + STREUUNG.umgerechnet))
    quellen.add(unten.quelle)
    if (oben) quellen.add(oben.quelle)
  }
  if (art !== 'gemessen' && t.indexQuellen) quellen.add(t.indexQuellen.karten)

  // 2. Wo macht der Prozessor Schluss?
  const limit = t.spiele.find((s) => s.id === a.spiel)?.limit
  const cpu = t.prozessoren.find((p) => p.chip === a.prozessor)
  if (!cpu) {
    const hoechstens = Math.min(bis, limit?.fps ?? Infinity)
    return { art: 'keine', grund: 'prozessor', hoechstens: Number.isFinite(hoechstens) ? aufrunden(hoechstens) : null }
  }
  let begrenztDurch: Schaetzung['begrenztDurch'] = 'grafikkarte'
  const grenze = prozessorGrenze(cpu, a.spiel, t)
  if (grenze) {
    const streuung = cpu.grenzen[a.spiel] ? STREUUNG.gemessen : STREUUNG.umgerechnet
    if (grenze < richtwert) begrenztDurch = 'prozessor'
    richtwert = Math.min(richtwert, grenze)
    von = Math.min(von, grenze * (1 - streuung))
    bis = Math.min(bis, grenze * (1 + streuung))
    const quelle = t.grenzenQuellen[a.spiel]
    if (quelle) quellen.add(quelle)
  } else {
    // Grenze unbekannt: Schlimmstenfalls bremst der Prozessor voll, bestenfalls gar nicht.
    von *= cpu.index / 100
    richtwert *= (1 + cpu.index / 100) / 2
  }
  if (t.indexQuellen && cpu.index < 100) quellen.add(t.indexQuellen.prozessoren)
  if (cpu.abgeleitet) quellen.add(cpu.abgeleitet.quelle)

  // 3. Hat das Spiel selbst ein Limit?
  if (limit) {
    if (limit.fps < richtwert) begrenztDurch = 'spiel'
    richtwert = Math.min(richtwert, limit.fps)
    von = Math.min(von, limit.fps * (1 - STREUUNG.gemessen))
    bis = Math.min(bis, limit.fps)
    quellen.add(limit.quelle)
  }

  if (!Number.isFinite(bis)) return { art: 'keine', grund: 'spiel' }
  return { art, von: abrunden(von), bis: aufrunden(bis), richtwert: Math.round(richtwert), begrenztDurch, quellen: [...quellen] }
}
