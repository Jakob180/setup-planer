import type { Kategorie } from '../../src/logik/modell'
import type { Merkmale } from '../../src/logik/vergleichspreis'
import { prozessorSchluessel } from '../../src/logik/modell/chip.ts'
import { chipsatzAus, pcieAus, stufeAus } from '../../src/logik/vergleichspreis/lesen.ts'
import { CPU_CHIPS, kartenChip } from '../opendb/uebersetze.ts'
import type { Eintrag } from './liste.ts'

/** Welche Abteilungen wir lesen, und welche Warenarten darin zählen. Der Rest sind Kabel, Halterungen und Ähnliches. */
export const ABTEILUNGEN: { kategorie: Kategorie; pfad: string; arten: RegExp }[] = [
  { kategorie: 'cpu', pfad: 'CPUs', arten: /^Prozessor$/ },
  { kategorie: 'grafikkarte', pfad: 'Grafikkarten', arten: /^Grafikkarte$/ },
  { kategorie: 'ram', pfad: 'Arbeitsspeicher', arten: /^Arbeitsspeicher$/ },
  { kategorie: 'ssd', pfad: 'SSD', arten: /^SSD$/ },
  { kategorie: 'mainboard', pfad: 'Mainboards', arten: /^Mainboard$/ },
  { kategorie: 'netzteil', pfad: 'Netzteile', arten: /^PC-Netzteil$/ },
  { kategorie: 'gehaeuse', pfad: 'PC-Gehäuse', arten: /Gehäuse$/ },
  { kategorie: 'monitor', pfad: 'Monitore', arten: /-Monitor$/ },
  // Wasserkühlungen stehen dort auch, eine eigene Abteilung dafür gibt es nur zusätzlich.
  { kategorie: 'kuehler', pfad: 'CPU-Kühler', arten: /^(CPU-Kühler|Wasserkühlung)$/ },
  { kategorie: 'festplatte', pfad: 'Festplatten', arten: /^Festplatte$/ },
  { kategorie: 'headset', pfad: 'Headsets', arten: /(Headset|Kopfhörer)$/ },
  { kategorie: 'maus', pfad: 'Eingabegeräte/Mäuse', arten: /Maus$/ },
  { kategorie: 'tastatur', pfad: 'Eingabegeräte/Tastaturen', arten: /Tastatur$/ },
  { kategorie: 'mikrofon', pfad: 'Mikrofone', arten: /Mikrofon$/ },
  { kategorie: 'webcam', pfad: 'Webcams', arten: /^Webcam$/ },
]

const AUFLOESUNG: Record<string, string> = { '1920x1080': 'fhd', '2560x1440': 'wqhd', '3840x2160': 'uhd' }
const FORMAT: Record<string, string> = { 'Mini-ITX': 'ITX', 'Micro-ATX': 'µATX', 'µATX': 'µATX', ATX: 'ATX', 'E-ATX': 'E-ATX' }

const zahlIn = (text: string | undefined, muster: RegExp): number | null => {
  const t = muster.exec(text ?? '')
  return t ? Number(t[1]!.replace(',', '.')) : null
}
const gb = (text: string | undefined) => {
  const tb = zahlIn(text, /^([\d,.]+)\s*TB\b/)
  return tb === null ? zahlIn(text, /^(\d+)\s*GB\b/) : Math.round(tb * 1000)
}
const sockel = (text = '') => (text === '' ? null : /^\d+$/.test(text) ? `LGA${text}` : text)

/** Sockel, für die es nur eine RAM-Art gibt. Beim LGA1700 steht sie höchstens im Namen. */
const RAM_ZUM_SOCKEL: Record<string, string> = { AM4: 'DDR4', AM5: 'DDR5', LGA1851: 'DDR5', LGA1200: 'DDR4' }
const ramArt = (e: Eintrag, sitz: string | null) => RAM_ZUM_SOCKEL[sitz ?? ''] ?? (/\b(DDR4|D4)\b/.test(e.name) ? 'DDR4' : /\b(DDR5|D5)\b/.test(e.name) ? 'DDR5' : null)

/** Liest heraus, was der Planer zum Vergleichen braucht. `null`: Dieses Angebot taugt nicht als Vergleich. */
export function deute(kategorie: Kategorie, e: Eintrag): Merkmale | null {
  const text = `${e.name} ${e.zusatz}`
  switch (kategorie) {
    case 'cpu': {
      const sitz = sockel(e.daten.Sockel)
      return sitz === null ? null : { chip: CPU_CHIPS.get(prozessorSchluessel(`${e.hersteller} ${e.name}`) ?? '') ?? null, sockel: sitz, kerne: zahlIn(e.daten.Kerne, /^(\d+)/) }
    }
    case 'grafikkarte': {
      const chip = kartenChip((e.daten.Grafikchip ?? '').replace(/^(NVIDIA|AMD|Intel)\s+/, ''), zahlIn(e.daten.Speicher, /^(\d+) GB/))
      return chip ? { chip } : null
    }
    case 'ram': {
      // Laptop- und Serverspeicher passt in keinen gewöhnlichen PC.
      if (!/^DIMM\b/.test(e.name) || /\b(ECC|Registered|RDIMM|CUDIMM)\b/i.test(text)) return null
      const typ = /^DDR\d/.exec(e.daten.Standard ?? '')?.[0] ?? null
      const groesse = gb(e.daten['Kapazität'])
      return typ && groesse ? { typ, gb: groesse, module: zahlIn(e.daten['Kapazität'], /\((\d+)x/) } : null
    }
    case 'ssd': {
      const anschluss = /\bM\.2\b/.test(text) ? (/\bSATA\b/.test(text) ? 'm2-sata' : 'm2-pcie') : /\bSATA\b/.test(text) && /2,5/.test(text + (e.daten.Bauform ?? '')) ? 'sata' : null
      const groesse = gb(e.daten['Kapazität'])
      return anschluss && groesse ? { anschluss, gb: groesse, pcie: pcieAus(text) } : null
    }
    case 'festplatte': {
      const groesse = gb(e.daten['Kapazität'])
      return groesse && /\bSATA\b/.test(text) && /3,5/.test(text) ? { gb: groesse } : null
    }
    case 'mainboard': {
      const sitz = sockel(e.daten.Sockel)
      return sitz === null ? null : { sockel: sitz, ramTyp: ramArt(e, sitz), chipsatz: chipsatzAus(e.daten.Chipsatz ?? ''), format: FORMAT[e.daten.Formfaktor ?? ''] ?? null }
    }
    case 'netzteil': {
      const watt = zahlIn(e.daten.Leistung, /^(\d+) Watt/)
      const format = /\bSFX/i.test(text) ? 'SFX' : /\b(TFX|Flex|1U|2U)\b/i.test(text) ? null : 'ATX'
      return watt && format ? { watt, format, stufe: stufeAus(`${e.daten.Feature ?? ''}`) } : null
    }
    case 'monitor': {
      const aufloesung = AUFLOESUNG[(e.daten['Auflösung'] ?? '').replace(/\s*Pixel/, '').replace(/\s/g, '')]
      const zoll = zahlIn(e.daten['Sichtbares Bild'], /\(([\d,]+) Zoll\)/)
      return aufloesung && zoll ? { zoll, aufloesung, hz: zahlIn(text, /(\d{2,3})\s?Hz\b/) } : null
    }
    default: return null
  }
}
