import type { DatenVon } from '../modell'
import { auswahl, unbekannt, type Auswahl, type Teil, type Urteil } from './typen'

/**
 * Annahmen, dokumentiert in docs/regeln.md:
 * - Prozessoren ohne veröffentlichten Höchstwert dürfen kurzzeitig das 1,35-Fache der TDP ziehen.
 * - Mainboard, RAM, SSD und Lüfter zusammen: 75 W.
 * - Reserve für Lastspitzen und leisen Betrieb: 30 %.
 */
const TDP_FAKTOR = 1.35
const REST_W = 75
const RESERVE = 1.3

export function cpuHoechstlast(cpu: DatenVon<'cpu'>): number | null {
  if (cpu.maxW !== null) return cpu.maxW
  return cpu.tdpW === null ? null : Math.round(cpu.tdpW * TDP_FAKTOR)
}

function lastVon({ eins, alle }: Auswahl) {
  const cpu = eins('cpu')
  const werte = [cpu ? cpuHoechstlast(cpu) : 0, ...alle('grafikkarte').map((g) => g.verbrauchW)]
  return {
    watt: REST_W + werte.reduce<number>((s, w) => s + (w ?? 0), 0),
    vollstaendig: werte.every((w) => w !== null),
  }
}

/** Geschätzte höchste Leistungsaufnahme des ganzen PCs. Unvollständig = mindestens so viel. */
export const schaetzeLast = (teile: Teil[]) => lastVon(auswahl(teile))

export function netzteil(a: Auswahl): Urteil {
  const nt = a.eins('netzteil')
  if (!nt) return null
  if (nt.watt === null) return unbekannt('die Leistung des Netzteils')
  const { watt: last, vollstaendig } = lastVon(a)
  if (nt.watt < last) return ['fehler', `Der PC kann rund ${last} W brauchen, das Netzteil liefert nur ${nt.watt} W.`]
  if (!vollstaendig) return unbekannt('wie viel Strom Prozessor und Grafikkarte brauchen,')
  const empfehlung = a.eins('grafikkarte')?.netzteilMinW ?? 0
  if (nt.watt < empfehlung) {
    return ['warnung', `Der Hersteller der Grafikkarte empfiehlt mindestens ${empfehlung} W, das Netzteil hat ${nt.watt} W.`]
  }
  const mitReserve = Math.round(last * RESERVE)
  if (nt.watt < mitReserve) {
    return ['warnung', `Das Netzteil reicht mit ${nt.watt} W knapp. Mit Reserve für Lastspitzen wären rund ${mitReserve} W sinnvoll.`]
  }
  return ['ok', `Der PC braucht höchstens rund ${last} W, das Netzteil liefert ${nt.watt} W und hat damit genug Reserve.`]
}
