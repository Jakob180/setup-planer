import { MAINBOARD_FORMATE } from '../modell'
import { unbekannt, type Auswahl, type Urteil } from './typen'

function mass(was: string, ist: number | null, platz: number | null): Urteil {
  if (ist === null) return unbekannt(`${was.replace(/^D/, 'd')}`)
  if (platz === null) return unbekannt('wie viel Platz das Gehäuse dafür hat,')
  return ist <= platz
    ? ['ok', `${was} beträgt ${ist} mm, im Gehäuse ist Platz für ${platz} mm.`]
    : ['fehler', `${was} beträgt ${ist} mm, im Gehäuse ist aber nur Platz für ${platz} mm.`]
}

export function mainboardFormat({ eins }: Auswahl): Urteil {
  const [board, gehaeuse] = [eins('mainboard'), eins('gehaeuse')]
  if (!board || !gehaeuse) return null
  if (!board.format) return unbekannt('das Format des Mainboards')
  if (!gehaeuse.mainboardFormat) return unbekannt('welche Mainboard-Formate ins Gehäuse passen,')
  const passt = MAINBOARD_FORMATE.indexOf(board.format) <= MAINBOARD_FORMATE.indexOf(gehaeuse.mainboardFormat)
  return passt
    ? ['ok', `Das Mainboard hat das Format ${board.format}, ins Gehäuse passt bis zu ${gehaeuse.mainboardFormat}.`]
    : ['fehler', `Das Mainboard hat das Format ${board.format}, ins Gehäuse passt aber höchstens ${gehaeuse.mainboardFormat}.`]
}

export function kartenlaenge({ eins }: Auswahl): Urteil {
  const [karte, gehaeuse] = [eins('grafikkarte'), eins('gehaeuse')]
  return karte && gehaeuse ? mass('Die Länge der Grafikkarte', karte.laengeMm, gehaeuse.grafikkarteMaxMm) : null
}

export function kuehlerhoehe({ eins }: Auswahl): Urteil {
  const [kuehler, gehaeuse] = [eins('kuehler'), eins('gehaeuse')]
  return kuehler && gehaeuse ? mass('Die Höhe des Kühlers', kuehler.hoeheMm, gehaeuse.kuehlerMaxMm) : null
}

export function netzteilPlatz({ eins }: Auswahl): Urteil {
  const [netzteil, gehaeuse] = [eins('netzteil'), eins('gehaeuse')]
  if (!netzteil || !gehaeuse) return null
  if (!netzteil.format) return unbekannt('das Format des Netzteils')
  if (!gehaeuse.netzteilFormat) return unbekannt('welches Netzteil-Format ins Gehäuse passt,')
  if (netzteil.format === 'ATX' && gehaeuse.netzteilFormat === 'SFX') {
    return ['fehler', 'Das Netzteil hat das große Format ATX, ins Gehäuse passt aber nur das kleine Format SFX.']
  }
  return mass('Die Länge des Netzteils', netzteil.laengeMm, gehaeuse.netzteilMaxMm)
}
