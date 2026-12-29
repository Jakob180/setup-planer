import type { Bedarf, Platz } from '../bedarf'
import { schaetzeFps, type FpsTabellen } from '../fps'
import { AUFLOESUNGEN, WEBCAM_AUFLOESUNGEN, type Aufloesung, type DatenVon, type Kategorie, type Produkt, type ProduktVon, type Spiel } from '../modell'

/**
 * Punkte messen, wie gut ein Teil zum Bedarf passt. Sie sind bewusst einfach gehalten,
 * damit man jede Empfehlung nachrechnen kann. Alle Werte stehen auch in docs/regeln.md.
 */
export const PUNKTE = {
  fps: 100, ram: 15, kerne: 10, ssd: 12, hertz: 30, aufloesung: 12, hoehenverstellbar: 8,
  farbe: 2, rgb: 3, leise: 6, klein: 6,
  /** Statt `kerne`, wenn oft auf den Prozessor gewartet wird: Videos, Programme übersetzen, Streaming */
  kerneRechenlast: 20,
  vram: 15, gewicht: 10, akku: 6, festplatte: 8, nas: 6,
  tischBreite: 10, stehtisch: 8, lordose: 4, armlehnen: 4, webcam: 6, lautsprecher: 4, maus: 3, wlan: 6, dimmbar: 2,
} as const

/** Ab hier merkt man keinen Unterschied mehr. */
const ZIEL = { gewichtG: 1400, akkuWh: 60, lautsprecherW: 8, mausDpi: 3200, wlanStandard: 6 }
/** Wurde nicht nach den Stunden gefragt, rechnen wir beim Stuhl mit einem halben Tag. */
const STUNDEN_UNBEKANNT = 4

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

const punkteKerne = (kerne: number | null, b: Bedarf, modus: Modus) =>
  (b.cpu.rechenlast ? PUNKTE.kerneRechenlast : PUNKTE.kerne) * anteil(kerne ?? 0, b.cpu.zielKerne, modus)
const punkteVram = (gb: number | null, b: Bedarf, modus: Modus) => (b.zielVramGb > 0 ? PUNKTE.vram * anteil(gb ?? 0, b.zielVramGb, modus) : 0)

/** Ein Laptop ist Prozessor, Arbeitsspeicher, SSD und Grafikkarte in einem. FPS schätzen wir für ihn nicht (docs/fps-schaetzung.md). */
function punkteLaptop(d: DatenVon<'laptop'>, b: Bedarf, modus: Modus): number {
  const unterwegs = b.unterwegs
    ? PUNKTE.gewicht * (d.gewichtG ? Math.min(1, ZIEL.gewichtG / d.gewichtG) : 0) + PUNKTE.akku * Math.min(1, (d.akkuWh ?? 0) / ZIEL.akkuWh)
    : 0
  return unterwegs + punkteKerne(d.kerne, b, modus) + punkteVram(d.vramGb, b, modus) +
    PUNKTE.ram * anteil(d.ramGb ?? 0, b.ramGb.ziel, modus) + PUNKTE.ssd * anteil(d.ssdGb ?? 0, b.ssdGb.ziel, modus)
}

/** Prozessor, Arbeitsspeicher und Grafikkarte hängen zusammen und werden gemeinsam bewertet. */
export function punkteKern(
  teile: { cpu?: ProduktVon<'cpu'>; ram?: ProduktVon<'ram'>; karte?: ProduktVon<'grafikkarte'>; laptop?: ProduktVon<'laptop'> },
  b: Bedarf, t: FpsTabellen, modus = BIS_ZUM_ZIEL,
): number {
  let punkte = 0
  const { gaming } = b
  if (gaming && (teile.cpu || teile.karte)) {
    const werte = gaming.spiele.map((s) => spielAnteil(s, gaming, teile.cpu?.daten.chip ?? null, teile.karte?.daten.chip ?? null, t, modus))
    punkte += (PUNKTE.fps * werte.reduce((x, y) => x + y, 0)) / werte.length
  }
  if (teile.ram?.daten.gbGesamt) punkte += PUNKTE.ram * anteil(teile.ram.daten.gbGesamt, b.ramGb.ziel, modus)
  if (teile.cpu) punkte += punkteKerne(teile.cpu.daten.kerne, b, modus)
  // Reicht das Minimum schon, etwa beim Spielen, zählen allein die FPS.
  if (teile.karte && b.zielVramGb > b.minVramGb) punkte += punkteVram(teile.karte.daten.vramGb, b, modus)
  if (teile.laptop) punkte += punkteLaptop(teile.laptop.daten, b, modus)
  return punkte
}

/** Alles, was unabhängig vom Rest zählt */
export function punkteEinzeln(platz: Platz, p: Produkt | null, b: Bedarf, modus = BIS_ZUM_ZIEL): number {
  switch (p?.kategorie) {
    case 'ssd': return PUNKTE.ssd * anteil(p.daten.gb ?? 0, b.ssdGb.ziel, modus)
    case 'monitor': return punkteMonitor(platz, p.daten, modus)
    case 'festplatte': return b.server ? platz.menge * PUNKTE.festplatte * anteil(p.daten.gb ?? 0, b.server.platteGb, modus) : 0
    case 'nas': return b.server ? PUNKTE.nas * anteil(p.daten.ramGb ?? 0, b.server.nasRamGb.ziel, modus) : 0
    case 'tisch':
      // 60 cm zu schmal ist so gut wie kein Tisch, dazwischen geht es gleichmäßig.
      return PUNKTE.tischBreite * Math.min(1, Math.max(0, 1 - (b.tischBreiteCm - (p.daten.breiteCm ?? 0)) / 60)) + (p.daten.stehhoehe && b.stundenProTag >= 6 ? PUNKTE.stehtisch : 0)
    case 'stuhl':
      return ((p.daten.lordose ? PUNKTE.lordose : 0) + (p.daten.armlehnen === 'verstellbar' ? PUNKTE.armlehnen : 0)) *
        ((b.stundenProTag || STUNDEN_UNBEKANNT) >= 4 ? 1 : 0.25)
    case 'webcam': return PUNKTE.webcam * anteil(p.daten.aufloesung ? WEBCAM_AUFLOESUNGEN.indexOf(p.daten.aufloesung) + 1 : 0, 2, modus)
    case 'lautsprecher': return PUNKTE.lautsprecher * Math.min(1, (p.daten.watt ?? 0) / ZIEL.lautsprecherW)
    case 'maus': return b.gaming ? PUNKTE.maus * Math.min(1, (p.daten.dpi ?? 0) / ZIEL.mausDpi) : 0
    case 'netzwerk': return PUNKTE.wlan * anteil(p.daten.wlanStandard ?? 0, ZIEL.wlanStandard, modus)
    case 'licht': return p.daten.dimmbar ? PUNKTE.dimmbar : 0
    default: return 0
  }
}

function punkteMonitor(platz: Platz, d: DatenVon<'monitor'>, modus: Modus): number {
  if (!platz.monitor) return 0
  const m = platz.monitor
  const stufe = (a: Aufloesung | null) => (a ? AUFLOESUNGEN.indexOf(a) + 1 : 1)
  return platz.menge * (
    PUNKTE.hertz * anteil(d.hz ?? 0, m.zielHz, modus) +
    PUNKTE.aufloesung * anteil(stufe(d.aufloesung), stufe(m.zielAufloesung), modus) +
    (m.hoehenverstellbar && d.hoehenverstellbar ? PUNKTE.hoehenverstellbar : 0)
  )
}

/** Teile, die man sieht. Nur bei ihnen zählt die Farbe. */
export const SICHTBAR: Kategorie[] = [
  'gehaeuse', 'grafikkarte', 'kuehler', 'ram', 'monitor', 'tastatur', 'maus', 'headset',
  'laptop', 'lautsprecher', 'mikrofon', 'webcam', 'tisch', 'stuhl', 'licht', 'tasche',
]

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
