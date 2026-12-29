import type { Aufloesung, DatenVon, Kategorie } from './produkt'

export const KATEGORIE_NAMEN: Record<Kategorie, string> = {
  cpu: 'Prozessor', kuehler: 'Kühler', mainboard: 'Mainboard', ram: 'Arbeitsspeicher', grafikkarte: 'Grafikkarte',
  ssd: 'SSD', netzteil: 'Netzteil', gehaeuse: 'Gehäuse', monitor: 'Monitor', tastatur: 'Tastatur', maus: 'Maus',
  headset: 'Headset', betriebssystem: 'Betriebssystem', laptop: 'Laptop', nas: 'NAS', festplatte: 'Festplatte',
  lautsprecher: 'Lautsprecher', mikrofon: 'Mikrofon', webcam: 'Webcam', tisch: 'Tisch', stuhl: 'Stuhl', licht: 'Licht',
  netzwerk: 'Netzwerk', tasche: 'Tasche', kabel: 'Kabel', zubehoer: 'Zubehör',
}

type Art<K extends 'licht' | 'netzwerk' | 'tasche' | 'kabel' | 'zubehoer'> = NonNullable<DatenVon<K>['art']>
/** Welche Art von Teil es genau ist, wo eine Kategorie mehrere umfasst */
export const ART_NAMEN: { [K in 'licht' | 'netzwerk' | 'tasche' | 'kabel' | 'zubehoer']: Record<Art<K>, string> } = {
  licht: { schreibtischlampe: 'Schreibtischlampe', monitorleuchte: 'Leuchte für den Monitor', 'led-streifen': 'LED-Streifen', videoleuchte: 'Videoleuchte' },
  netzwerk: { router: 'WLAN-Router', switch: 'Switch', 'access-point': 'Access Point', 'wlan-adapter': 'WLAN-Adapter', repeater: 'WLAN-Verstärker', powerline: 'Powerline' },
  tasche: { rucksack: 'Rucksack', tasche: 'Tasche', huelle: 'Schutzhülle' },
  kabel: { lan: 'Netzwerkkabel', hdmi: 'HDMI-Kabel', displayport: 'DisplayPort-Kabel', 'usb-c': 'USB-C-Kabel', strom: 'Stromkabel', anderes: 'Kabel' },
  zubehoer: { mauspad: 'Mauspad', monitorarm: 'Monitorarm', 'usb-hub': 'USB-Hub', dockingstation: 'Dockingstation', anderes: 'Zubehör' },
}
export const SYSTEM_NAMEN: Record<NonNullable<DatenVon<'laptop'>['system']>, string> = { windows: 'Windows', macos: 'macOS', linux: 'Linux', ohne: 'ohne Betriebssystem' }
export const WEBCAM_NAMEN: Record<NonNullable<DatenVon<'webcam'>['aufloesung']>, string> = { hd: 'HD', fhd: 'Full HD', uhd: '4K' }

export const AUFLOESUNG_NAMEN: Record<Aufloesung, string> = { fhd: 'Full HD', wqhd: 'WQHD', uhd: '4K' }

/** 1.234,5 – mit Punkt als Tausendertrennung, wie in Preisen gewohnt */
export const zahl = (x: number) => x.toLocaleString('de-DE')
export const euro = (cent: number) => `${(cent / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}\u00a0€`
/** Hält Zahl und Einheit in einer Zeile. */
export const festeEinheiten = (text: string) => text.replace(/(\d) (?=(?:€|W|mm|GB|TB|Hz|FPS|×)(?!\p{L}))/gu, '$1\u00a0').replace(/× (?=\d)/g, '×\u00a0')
export const speicherGroesse = (gb: number) => (gb >= 1000 ? `${zahl(gb / 1000)} TB` : `${gb} GB`)
