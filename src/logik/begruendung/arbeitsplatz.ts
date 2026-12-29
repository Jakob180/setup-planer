import type { Bedarf } from '../bedarf'
import { ART_NAMEN, WEBCAM_NAMEN, speicherGroesse, zahl, type DatenVon } from '../modell'

/** Sätze zu allem, was nicht im Gehäuse steckt. Jeder nennt nur Werte, die in den Daten stehen. */

const meter = (cm: number) => `${zahl(cm / 100)} m`
const kilo = (g: number) => `${zahl(Math.round(g / 100) / 10)} kg`
const TON = { klinke: 'Klinke', usb: 'USB', bluetooth: 'Bluetooth' }
const oder = (liste: string[]) => (liste.length < 2 ? liste.join('') : `${liste.slice(0, -1).join(', ')} oder ${liste.at(-1)}`)

/** Ab hier merkt man das Gewicht im Rucksack deutlich. */
const SCHWER_G = 1800

export function laptop(d: DatenVon<'laptop'>, b: Bedarf): string {
  const eckdaten = [d.kerne && `${d.kerne} Kerne`, d.ramGb && `${d.ramGb} GB Arbeitsspeicher`, d.ssdGb && `${speicherGroesse(d.ssdGb)} Speicherplatz`].filter(Boolean).join(', ')
  const knapp = [
    (d.ramGb ?? 0) < b.ramGb.ziel && `${b.ramGb.ziel} GB Arbeitsspeicher`,
    (d.ssdGb ?? 0) < b.ssdGb.ziel && `${speicherGroesse(b.ssdGb.ziel)} Speicherplatz`,
  ].filter(Boolean).join(' und ')
  const karte = b.minVramGb > 0 && d.vramGb && d.grafik ? `, dazu eine eigene Grafikkarte (${d.grafik})` : ''
  const tragen = b.unterwegs && d.gewichtG ? ` Mit ${kilo(d.gewichtG)} ist er ${d.gewichtG > SCHWER_G ? 'zum täglichen Tragen eher schwer' : 'leicht genug zum täglichen Tragen'}.` : ''
  const system = d.system === 'ohne' ? ' Ein Betriebssystem ist nicht dabei.' : ''
  return `Hat ${eckdaten || 'keine bekannten Eckdaten'}${karte}${knapp ? `, besser wären ${knapp}` : ', das reicht für dein Vorhaben'}.${tragen}${system}`
}

export function nas(d: DatenVon<'nas'>, b: Bedarf): string {
  const dienste = b.server && b.server.nasRamGb.ziel > 2 && d.ramGb
    ? `, und ${d.ramGb} GB Arbeitsspeicher ${d.ramGb >= b.server.nasRamGb.ziel ? 'reichen für deine Dienste' : 'genügen für den Anfang'}`
    : ''
  return `${d.schaechte ? `Hat Platz für ${d.schaechte} Festplatten` : 'Speichert deine Dateien im Heimnetz'} und läuft als eigenes Gerät, auch wenn der PC aus ist${dienste}.`
}

export function festplatte(d: DatenVon<'festplatte'>, b: Bedarf): string {
  const groesse = d.gb ? speicherGroesse(d.gb) : 'Zusätzlicher Speicherplatz'
  const dauer = d.dauerbetrieb ? ', vom Hersteller für den Dauerbetrieb freigegeben' : ''
  return b.server && b.server.platten > 1
    ? `${groesse}${dauer}. Auf beiden Platten liegt dasselbe, so ist nach einem Defekt nichts weg. Ein Backup an einem anderen Ort ersetzt das nicht.`
    : `${groesse}${dauer}. Geht die Platte kaputt, sind die Dateien weg, also mach zusätzlich ein Backup.`
}

export const lautsprecher = (d: DatenVon<'lautsprecher'>) =>
  `Anschluss per ${d.anschluesse ? oder(d.anschluesse.map((a) => TON[a])) : 'unbekanntem Stecker'}${d.watt ? `, ${d.watt} W Leistung` : ''}.`

export const mikrofon = (d: DatenVon<'mikrofon'>) =>
  d.anschluss === 'xlr'
    ? 'Hat einen XLR-Anschluss, du brauchst also zusätzlich ein Audio-Interface.'
    : `${d.anschluss === 'usb' ? 'Wird per USB angesteckt und braucht kein weiteres Gerät' : 'Nimmt deine Stimme getrennt vom Headset auf'}.`

export const webcam = (d: DatenVon<'webcam'>) =>
  `Filmt ${d.aufloesung ? `in ${WEBCAM_NAMEN[d.aufloesung]}` : 'in unbekannter Auflösung'}${d.mikrofon ? ', ein Mikrofon ist eingebaut' : ''}.`

export function tisch(d: DatenVon<'tisch'>, b: Bedarf): string {
  if (!d.breiteCm) return 'Zur Breite haben wir keine Angabe, miss vor dem Kauf nach.'
  const masse = `Ist ${d.breiteCm} cm breit${d.tiefeCm ? ` und ${d.tiefeCm} cm tief` : ''}`
  const platz = d.breiteCm >= b.tischBreiteCm ? 'genug für das, was du daraufstellen willst' : `bequemer wären ${b.tischBreiteCm} cm Breite`
  return `${masse}, ${platz}${d.stehhoehe ? ', und lässt sich zum Arbeiten im Stehen hochfahren' : ''}.`
}

export function stuhl(d: DatenVon<'stuhl'>, b: Bedarf): string {
  const kann = [d.lordose && 'stützt den unteren Rücken', d.armlehnen === 'verstellbar' && 'hat verstellbare Armlehnen'].filter(Boolean).join(' und ')
  const traegt = d.maxLastKg ? `Trägt bis zu ${d.maxLastKg} kg` : 'Zur Belastbarkeit fehlt eine Angabe'
  if (kann) return `${traegt}, ${kann}${b.stundenProTag >= 4 ? `, das zählt bei ${zahl(b.stundenProTag)} Stunden am Tag` : ''}.`
  return `${traegt}, eine Stütze für den unteren Rücken nennt der Hersteller ${d.lordose === false ? 'nicht' : 'keine'}.`
}

export function licht(d: DatenVon<'licht'>): string {
  const wozu = {
    schreibtischlampe: 'Beleuchtet den Schreibtisch, damit der Bildschirm nicht die einzige Lichtquelle ist',
    monitorleuchte: 'Sitzt oben am Monitor und beleuchtet den Tisch, ohne dort Platz zu brauchen',
    'led-streifen': 'Gibt indirektes Licht hinter Tisch oder Monitor',
    videoleuchte: 'Beleuchtet dein Gesicht, damit die Kamera ein helles Bild bekommt',
  }
  return `${d.art ? wozu[d.art] : 'Zusätzliches Licht für den Arbeitsplatz'}${d.dimmbar ? ', die Helligkeit ist einstellbar' : ''}.`
}

export function netzwerk(d: DatenVon<'netzwerk'>): string {
  const wlan = d.wlanStandard ? `WLAN ${d.wlanStandard}` : 'WLAN'
  switch (d.art) {
    case 'router': return `Bringt ${wlan}${d.lanPlaetze ? ` und ${d.lanPlaetze} Netzwerkbuchsen` : ''} ins Haus, ${d.modem ? 'das Modem für DSL ist eingebaut' : 'das Modem deines Internetanbieters brauchst du weiterhin'}.`
    case 'switch': return `Macht aus einer Netzwerkbuchse mehrere${d.lanPlaetze ? `, insgesamt hat er ${d.lanPlaetze}` : ''}.`
    case 'access-point': return `Bringt ${wlan} an eine Stelle, an der schon ein Netzwerkkabel liegt.`
    case 'wlan-adapter': return `Rüstet einen Rechner per USB mit ${wlan} nach.`
    case 'repeater': return `Verlängert das vorhandene Netz mit ${wlan} in Räume mit schlechtem Empfang.`
    case 'powerline': return 'Schickt das Netzwerk über die Stromleitung in andere Räume.'
    default: return 'Gehört zum Heimnetz, die genaue Art ist nicht angegeben.'
  }
}

export const tasche = (d: DatenVon<'tasche'>, geraet: DatenVon<'laptop'> | undefined) =>
  `${d.art ? ART_NAMEN.tasche[d.art] : 'Tasche'} für Laptops${d.maxZoll ? ` bis ${zahl(d.maxZoll)} Zoll` : ''}${geraet?.zoll ? `, deiner hat ${zahl(geraet.zoll)} Zoll` : ''}.`

export const kabel = (d: DatenVon<'kabel'>) =>
  `${d.art ? ART_NAMEN.kabel[d.art] : 'Kabel'}${d.laengeCm ? ` mit ${meter(d.laengeCm)} Länge` : ', Länge nicht angegeben'}${d.art === 'lan' ? ', damit der Rechner ohne WLAN ins Internet kommt' : ''}.`

export function zubehoer(d: DatenVon<'zubehoer'>): string {
  switch (d.art) {
    case 'mauspad': return 'Eine gleichmäßige Unterlage für die Maus.'
    case 'monitorarm': return `Trägt Monitore${d.maxZoll ? ` bis ${zahl(d.maxZoll)} Zoll` : ''} und macht den Platz darunter frei.`
    case 'usb-hub': return 'Macht aus einem USB-Anschluss mehrere.'
    case 'dockingstation': return 'Verbindet Monitore, Maus und Netzwerk über ein einziges Kabel mit dem Laptop.'
    default: return 'Zubehör, zu dem wir keine genaueren Angaben haben.'
  }
}
