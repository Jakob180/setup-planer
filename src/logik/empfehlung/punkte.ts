import type { Bedarf, Platz } from '../bedarf'
import { schaetzeFps, type FpsTabellen } from '../fps'
import { AUFLOESUNGEN, type Aufloesung, type Kategorie, type Produkt, type ProduktVon, type Spiel } from '../modell'

/**
 * Punkte messen, wie gut ein Teil zum Bedarf passt. Sie sind bewusst einfach gehalten,
 * damit man jede Empfehlung nachrechnen kann. Alle Werte stehen auch in docs/regeln.md.
 */
export const PUNKTE = {
  fps: 100, ram: 15, kerne: 10, ssd: 12, hertz: 15, aufloesung: 12, hoehenverstellbar: 8,
  farbe: 2, rgb: 3, leise: 6, klein: 6,
} as const

/** So viele Punkte muss ein Aufpreis von 100 € mindestens bringen, sonst bleibt das Geld übrig. */
export const PUNKTE_PRO_100_EURO = 2

export type Modus = {
  /** Zählt auch Leistung über dem Ziel, mit abnehmender Wirkung. Nur für "günstiger" und "stärker". */
  spielraum: boolean
}
const BIS_ZUM_ZIEL: Modus = { spielraum: false }

function anteil(ist: number, ziel: number, { spielraum }: Modus): number {
  const x = ist / ziel
  if (x <= 1) return x
  return spielraum ? 1 + 0.25 * Math.log2(x) : 1
}

/**
 * Für Spiele ohne Messwert gilt eine Karte als ausreichend, die Tom's Hardware für diese
 * Auflösung empfiehlt: RTX 5060 für Full HD, RTX 5070 für WQHD, RX 9070 XT für 4K.
 * Ohne aufwendige Grafik (Stufe niedrig oder mittel) reichen 40 Prozent davon.
 */
const EMPFOHLENE_KARTE: Record<Aufloesung, string> = { fhd: 'rtx-5060', wqhd: 'rtx-5070', uhd: 'rx-9070-xt' }

function spielAnteil(spiel: Spiel, g: NonNullable<Bedarf['gaming']>, cpu: string | null, karte: string | null, t: FpsTabellen, modus: Modus) {
  const rechne = (prozessor: string | null) => schaetzeFps({ spiel, aufloesung: g.aufloesung, grafik: g.grafik, karte, prozessor }, t)
  let s = rechne(cpu)
  // Unbekannter eigener Prozessor: Karten trotzdem vergleichen, als wäre er schnell genug.
  if (s.art === 'keine' && s.grund === 'prozessor') s = rechne(t.prozessoren.find((p) => p.index === 100)?.chip ?? null)
  if (s.art !== 'keine') return anteil(s.richtwert, g.zielFps, modus)
  const index = (chip: string | null) => t.karten.find((k) => k.chip === chip)?.[g.aufloesung]
  const [ist, soll] = [index(karte), index(EMPFOHLENE_KARTE[g.aufloesung])]
  return ist && soll ? anteil(ist, soll * (g.grafik === 'hoch' ? 1 : 0.4), modus) : 0.5
}

/** Prozessor, Arbeitsspeicher und Grafikkarte hängen zusammen und werden gemeinsam bewertet. */
export function punkteKern(
  teile: { cpu?: ProduktVon<'cpu'>; ram?: ProduktVon<'ram'>; karte?: ProduktVon<'grafikkarte'> },
  b: Bedarf, t: FpsTabellen, modus = BIS_ZUM_ZIEL,
): number {
  let punkte = 0
  const { gaming } = b
  if (gaming && (teile.cpu || teile.karte)) {
    const werte = gaming.spiele.map((s) => spielAnteil(s, gaming, teile.cpu?.daten.chip ?? null, teile.karte?.daten.chip ?? null, t, modus))
    punkte += (PUNKTE.fps * werte.reduce((x, y) => x + y, 0)) / werte.length
  }
  if (teile.ram?.daten.gbGesamt) punkte += PUNKTE.ram * anteil(teile.ram.daten.gbGesamt, b.ramGb.ziel, modus)
  if (teile.cpu?.daten.kerne) punkte += PUNKTE.kerne * anteil(teile.cpu.daten.kerne, b.cpu.zielKerne, modus)
  return punkte
}

/** SSD und Monitor: unabhängig vom Rest */
export function punkteEinzeln(platz: Platz, p: Produkt | null, b: Bedarf, modus = BIS_ZUM_ZIEL): number {
  if (p?.kategorie === 'ssd') return PUNKTE.ssd * anteil(p.daten.gb ?? 0, b.ssdGb.ziel, modus)
  if (p?.kategorie !== 'monitor' || !platz.monitor) return 0
  const m = platz.monitor
  const stufe = (a: Aufloesung | null) => (a ? AUFLOESUNGEN.indexOf(a) + 1 : 1)
  return platz.menge * (
    PUNKTE.hertz * anteil(p.daten.hz ?? 0, m.zielHz, modus) +
    PUNKTE.aufloesung * anteil(stufe(p.daten.aufloesung), stufe(m.zielAufloesung), modus) +
    (m.hoehenverstellbar && p.daten.hoehenverstellbar ? PUNKTE.hoehenverstellbar : 0)
  )
}

/** Teile, die man sieht. Nur bei ihnen zählt die Farbe. */
export const SICHTBAR: Kategorie[] = ['gehaeuse', 'grafikkarte', 'kuehler', 'ram', 'monitor', 'tastatur', 'maus', 'headset']

export function punkteWunsch(platz: Platz, p: Produkt | null, { wuensche: w }: Bedarf): number {
  if (!p) return 0
  let punkte = 0
  if (w.farbe !== 'egal' && SICHTBAR.includes(p.kategorie) && p.farbe === w.farbe) punkte += PUNKTE.farbe
  if (w.rgb === 'ja' && p.rgb) punkte += PUNKTE.rgb
  if (w.rgb === 'nein' && p.rgb) punkte -= PUNKTE.rgb
  if (w.leise && p.kategorie === 'kuehler') punkte += PUNKTE.leise
  if (w.klein && p.kategorie === 'gehaeuse' && p.daten.volumenL) punkte += PUNKTE.klein * Math.max(0, 1 - p.daten.volumenL / 60)
  return punkte * platz.menge
}
