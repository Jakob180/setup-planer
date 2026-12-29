import { AUFLOESUNG_NAMEN, speicherGroesse, zahl, type Produkt } from '../modell'

const VERBINDUNG = { kabel: 'mit Kabel', funk: 'kabellos' }
const ANSCHLUSS = { usb: 'USB', klinke: 'Klinke', funk: 'kabellos' }
export const SSD_BAUFORM = { 'm2-pcie': 'M.2 PCIe', 'm2-sata': 'M.2 SATA', sata: '2,5 Zoll SATA' }

/** Das Wichtigste eines Teils in einer Zeile. Was nicht bekannt ist, fehlt einfach. */
export function kurzdaten(p: Produkt): string {
  return teile(p).filter(Boolean).join(', ')
}

function teile(p: Produkt): (string | null | false | 0 | undefined)[] {
  switch (p.kategorie) {
    case 'cpu': return [p.daten.kerne && `${p.daten.kerne} Kerne`, p.daten.sockel && `Sockel ${p.daten.sockel}`, p.daten.grafik && 'mit Grafikeinheit']
    case 'kuehler': return [p.daten.maxTdpW && `bis ${p.daten.maxTdpW} W`, p.daten.hoeheMm && `${p.daten.hoeheMm} mm hoch`]
    case 'mainboard': return [p.daten.sockel && `Sockel ${p.daten.sockel}`, p.daten.ramTyp, p.daten.format, p.daten.wlan && 'WLAN']
    case 'ram': return [p.daten.gbGesamt && `${p.daten.gbGesamt} GB`, p.daten.typ, p.daten.module && `${p.daten.module} Riegel`, p.daten.mts && `${zahl(p.daten.mts)} MT/s`]
    case 'grafikkarte': return [p.daten.vramGb && `${p.daten.vramGb} GB Grafikspeicher`, p.daten.laengeMm && `${p.daten.laengeMm} mm lang`]
    case 'ssd': return [p.daten.gb && speicherGroesse(p.daten.gb), p.daten.anschluss && SSD_BAUFORM[p.daten.anschluss]]
    case 'netzteil': return [p.daten.watt && `${p.daten.watt} W`, p.daten.effizienz]
    case 'gehaeuse': return [p.daten.mainboardFormat && `für Mainboards bis ${p.daten.mainboardFormat}`, p.daten.volumenL && `${p.daten.volumenL} Liter`]
    case 'monitor': return [p.daten.zoll && `${zahl(p.daten.zoll)} Zoll`, p.daten.aufloesung && AUFLOESUNG_NAMEN[p.daten.aufloesung], p.daten.hz && `${p.daten.hz} Hz`, p.daten.hoehenverstellbar && 'höhenverstellbar']
    case 'tastatur': return [p.daten.verbindung && VERBINDUNG[p.daten.verbindung], p.daten.layout && `Layout ${p.daten.layout}`]
    case 'maus': return [p.daten.verbindung && VERBINDUNG[p.daten.verbindung], p.daten.dpi && `bis ${zahl(p.daten.dpi)} dpi`]
    case 'headset': return [p.daten.anschluss && ANSCHLUSS[p.daten.anschluss], p.daten.mikrofon && 'mit Mikrofon']
    case 'betriebssystem': return [p.daten.sprache && `Sprache ${p.daten.sprache}`]
  }
}
