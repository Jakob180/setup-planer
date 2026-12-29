import type { BildAnschluesse, BildTyp } from '../modell'
import { unbekannt, type Auswahl, type Urteil } from './typen'

export const BILD_NAMEN: Record<BildTyp, string> = {
  hdmi: 'HDMI', displayport: 'DisplayPort', dvi: 'DVI', vga: 'VGA', 'usb-c': 'USB-C',
}

export function bildausgabe({ eins }: Auswahl): Urteil {
  const cpu = eins('cpu')
  if (!cpu || eins('grafikkarte')) return null
  if (cpu.grafik === null) return unbekannt('ob der Prozessor eine eigene Grafikeinheit hat,')
  return cpu.grafik
    ? ['ok', 'Der Prozessor hat eine eigene Grafikeinheit und kann das Bild selbst ausgeben.']
    : ['fehler', 'Es fehlt eine Grafikkarte: Dieser Prozessor hat keine eigene Grafikeinheit, der Bildschirm bliebe schwarz.']
}

/** Findet für jeden Monitor einen eigenen Ausgang (kleines Zuordnungsproblem, per Ausprobieren gelöst). */
function verteile(monitore: BildTyp[][], frei: BildTyp[]): boolean {
  const [erster, ...rest] = monitore
  if (!erster) return true
  return erster.some((typ) => {
    const i = frei.indexOf(typ)
    return i >= 0 && verteile(rest, frei.toSpliced(i, 1))
  })
}

const einzeln = (liste: BildAnschluesse) => liste.flatMap((a) => Array<BildTyp>(a.anzahl).fill(a.typ))
const namen = (typen: BildTyp[]) => [...new Set(typen)].map((t) => BILD_NAMEN[t]).join(', ')

export function monitoranschluss({ eins, alle }: Auswahl): Urteil {
  const monitore = alle('monitor')
  const karte = eins('grafikkarte')
  const board = eins('mainboard')
  if (monitore.length === 0 || (!karte && !board)) return null
  const wo = karte ? 'die Grafikkarte' : 'das Mainboard'
  const ausgaenge = karte ? karte.anschluesse : board!.bildAusgaenge
  if (!ausgaenge) return unbekannt(`welche Bildanschlüsse ${wo} hat,`)
  const frei = einzeln(ausgaenge)
  if (monitore.length > frei.length) {
    return ['fehler', `Es sind ${monitore.length} Monitore geplant, ${wo} hat aber nur ${frei.length} Bildanschlüsse.`]
  }
  if (monitore.some((m) => !m.anschluesse)) return unbekannt('welche Anschlüsse der Monitor hat,')
  const eingaenge = monitore.map((m) => [...new Set(einzeln(m.anschluesse!))])
  return verteile(eingaenge, frei)
    ? ['ok', `${monitore.length === 1 ? 'Der Monitor lässt' : monitore.length === 2 ? 'Beide Monitore lassen' : `Alle ${monitore.length} Monitore lassen`} sich direkt anschließen (${namen(frei)}).`]
    : ['warnung', `Nur mit Adapter: ${namen(frei)} am PC und ${namen(eingaenge.flat())} am Monitor passen nicht direkt zusammen.`]
}
