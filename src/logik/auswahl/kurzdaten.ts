import { ART_NAMEN, AUFLOESUNG_NAMEN, SYSTEM_NAMEN, WEBCAM_NAMEN, speicherGroesse, zahl, type Produkt } from '../modell'

const VERBINDUNG = { kabel: 'mit Kabel', funk: 'kabellos' }
const ANSCHLUSS = { usb: 'USB', klinke: 'Klinke', funk: 'kabellos' }
export const TON_NAMEN = { klinke: 'Klinke', usb: 'USB', bluetooth: 'Bluetooth' }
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
    case 'laptop': return [
      p.daten.zoll && `${zahl(p.daten.zoll)} Zoll`, p.daten.prozessor, p.daten.ramGb && `${p.daten.ramGb} GB RAM`, p.daten.ssdGb && speicherGroesse(p.daten.ssdGb),
      p.daten.vramGb ? p.daten.grafik : null, p.daten.gewichtG && `${zahl(p.daten.gewichtG / 1000)} kg`, p.daten.system && SYSTEM_NAMEN[p.daten.system],
    ]
    case 'nas': return [p.daten.schaechte && `für ${p.daten.schaechte} ${p.daten.schaechte === 1 ? 'Festplatte' : 'Festplatten'}`, p.daten.ramGb && `${p.daten.ramGb} GB RAM`]
    case 'festplatte': return [p.daten.gb && speicherGroesse(p.daten.gb), p.daten.upm && `${zahl(p.daten.upm)} U/min`, p.daten.dauerbetrieb && 'für Dauerbetrieb']
    case 'lautsprecher': return [p.daten.anschluesse?.map((a) => TON_NAMEN[a]).join(' und '), p.daten.watt && `${p.daten.watt} W`]
    case 'mikrofon': return [p.daten.anschluss && p.daten.anschluss.toUpperCase()]
    case 'webcam': return [p.daten.aufloesung && WEBCAM_NAMEN[p.daten.aufloesung], p.daten.mikrofon && 'mit Mikrofon']
    case 'tisch': return [
      p.daten.breiteCm && p.daten.tiefeCm ? `${p.daten.breiteCm} × ${p.daten.tiefeCm} cm` : p.daten.breiteCm && `${p.daten.breiteCm} cm breit`,
      p.daten.stehhoehe && 'zum Stehen', p.daten.maxLastKg && `trägt ${p.daten.maxLastKg} kg`,
    ]
    case 'stuhl': return [p.daten.lordose && 'mit Rückenstütze', p.daten.armlehnen === 'verstellbar' && 'verstellbare Armlehnen', p.daten.maxLastKg && `trägt ${p.daten.maxLastKg} kg`]
    case 'licht': return [p.daten.art && ART_NAMEN.licht[p.daten.art], p.daten.lumen && `${zahl(p.daten.lumen)} Lumen`, p.daten.dimmbar && 'dimmbar']
    case 'netzwerk': return [
      p.daten.art && ART_NAMEN.netzwerk[p.daten.art], p.daten.wlanStandard && `WLAN ${p.daten.wlanStandard}`,
      p.daten.lanPlaetze && `${p.daten.lanPlaetze} LAN-Buchsen`, p.daten.modem && 'mit Modem',
    ]
    case 'tasche': return [p.daten.art && ART_NAMEN.tasche[p.daten.art], p.daten.maxZoll && `bis ${zahl(p.daten.maxZoll)} Zoll`]
    case 'kabel': return [p.daten.art && ART_NAMEN.kabel[p.daten.art], p.daten.laengeCm && `${zahl(p.daten.laengeCm / 100)} m`]
    case 'zubehoer': return [p.daten.art && ART_NAMEN.zubehoer[p.daten.art], p.daten.maxZoll && `bis ${zahl(p.daten.maxZoll)} Zoll`]
  }
}
