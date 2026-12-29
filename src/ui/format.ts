import { useEffect, useRef, useState } from 'react'
import { KATEGORIE_NAMEN, festeEinheiten, type Position, type Setup } from '../logik/modell'

export const datum = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('de-AT', { day: '2-digit', month: '2-digit', year: 'numeric' })
export const heute = () => new Date().toLocaleDateString('sv-SE')

/** Für Eingabefelder: 1.700 oder 49,90, ohne Eurozeichen */
export const alsBetrag = (cent: number | null) => (cent === null ? '' : (cent / 100).toLocaleString('de-DE', { minimumFractionDigits: cent % 100 ? 2 : 0 }))

export const titelVon = (p: { hersteller: string; modell: string }) => festeEinheiten(`${p.hersteller} ${p.modell}`.trim())

/** Zählt beim Ändern kurz zum neuen Wert. Wer weniger Bewegung eingestellt hat, sieht ihn sofort. */
export function useZaehler(ziel: number, dauerMs = 350): number {
  const [wert, setzeWert] = useState(ziel)
  const jetzt = useRef(ziel)
  useEffect(() => {
    const von = jetzt.current
    if (von === ziel) return
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let bild = 0
    const start = performance.now()
    const schritt = (zeit: number) => {
      const t = ruhig ? 1 : Math.min(1, Math.max(0, (zeit - start) / dauerMs))
      jetzt.current = t === 1 ? ziel : Math.round(von + (ziel - von) * (1 - (1 - t) ** 3))
      setzeWert(jetzt.current)
      if (t < 1) bild = requestAnimationFrame(schritt)
    }
    bild = requestAnimationFrame(schritt)
    return () => cancelAnimationFrame(bild)
  }, [ziel, dauerMs])
  return wert
}

export const FELD_NAMEN: Record<string, string> = {
  preis: 'Preis', farbe: 'Farbe', rgb: 'RGB', chip: 'Chip', sockel: 'Sockel', ramTypen: 'RAM-Typen', tdpW: 'TDP', maxW: 'Höchstverbrauch',
  kerne: 'Kerne', grafik: 'Grafikeinheit', kuehlerDabei: 'Kühler dabei', hoeheMm: 'Höhe', maxTdpW: 'Kühlleistung', ramTyp: 'RAM-Typ',
  ramPlaetze: 'RAM-Plätze', ramMaxGb: 'RAM höchstens', format: 'Format', m2Plaetze: 'M.2-Plätze', wlan: 'WLAN', bildAusgaenge: 'Bildausgänge',
  typ: 'Typ', module: 'Riegel', gbProModul: 'GB pro Riegel', gbGesamt: 'GB gesamt', mts: 'Takt', vramGb: 'Grafikspeicher', laengeMm: 'Länge',
  verbrauchW: 'Verbrauch', netzteilMinW: 'Netzteil-Empfehlung', anschluesse: 'Anschlüsse', anschluss: 'Anschluss', gb: 'Größe', leseMbs: 'Lesetempo',
  watt: 'Leistung', effizienz: 'Effizienz', mainboardFormat: 'Mainboard-Format', grafikkarteMaxMm: 'Platz Grafikkarte', kuehlerMaxMm: 'Platz Kühler',
  netzteilFormat: 'Netzteil-Format', netzteilMaxMm: 'Platz Netzteil', volumenL: 'Volumen', zoll: 'Zoll', aufloesung: 'Auflösung', hz: 'Hertz',
  panel: 'Panel', hoehenverstellbar: 'Höhenverstellbar', verbindung: 'Verbindung', layout: 'Layout', dpi: 'dpi', mikrofon: 'Mikrofon', sprache: 'Sprache',
  sataPlaetze: 'SATA-Anschlüsse', festplattenPlaetze: 'Festplattenplätze', pixel: 'Bildpunkte', prozessor: 'Prozessor', ramGb: 'Arbeitsspeicher', ssdGb: 'SSD',
  gewichtG: 'Gewicht', akkuWh: 'Akku', system: 'Betriebssystem', schaechte: 'Festplattenplätze', upm: 'Drehzahl', dauerbetrieb: 'Eignung für Dauerbetrieb',
  breiteCm: 'Breite', tiefeCm: 'Tiefe', stehhoehe: 'Stehhöhe', maxLastKg: 'Traglast', lordose: 'Rückenstütze', armlehnen: 'Armlehnen', art: 'Art',
  lumen: 'Helligkeit', dimmbar: 'Dimmbar', wlanStandard: 'WLAN-Version', lanPlaetze: 'Netzwerkbuchsen', modem: 'Modem', maxZoll: 'größte Zollzahl', laengeCm: 'Länge',
}

/** "Monitor", und wenn es mehrere gibt "Monitor 2" */
export function platzName(position: Position, setup: Setup): string {
  const n = setup.positionen.filter((p) => p.kategorie === position.kategorie).indexOf(position)
  return KATEGORIE_NAMEN[position.kategorie] + (n > 0 ? ` ${n + 1}` : '')
}
