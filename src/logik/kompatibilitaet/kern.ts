import { summe, unbekannt, type Auswahl, type Urteil } from './typen'
import { cpuHoechstlast } from './strom'

export function sockel({ eins }: Auswahl): Urteil {
  const [cpu, board] = [eins('cpu'), eins('mainboard')]
  if (!cpu || !board) return null
  if (!cpu.sockel) return unbekannt('der Sockel des Prozessors')
  if (!board.sockel) return unbekannt('der Sockel des Mainboards')
  return cpu.sockel === board.sockel
    ? ['ok', `Prozessor und Mainboard haben beide den Sockel ${cpu.sockel}.`]
    : ['fehler', `Der Prozessor braucht den Sockel ${cpu.sockel}, das Mainboard hat ${board.sockel}. Er lässt sich nicht einsetzen.`]
}

export function ramTyp({ eins, alle }: Auswahl): Urteil {
  const board = eins('mainboard')
  const kits = alle('ram')
  if (!board || kits.length === 0) return null
  const typ = board.ramTyp
  if (!typ) return unbekannt('der RAM-Typ des Mainboards')
  const falsch = kits.find((k) => k.typ && k.typ !== typ)
  if (falsch) return ['fehler', `Das Mainboard braucht ${typ}, der Arbeitsspeicher ist ${falsch.typ}. Er passt nicht in die Steckplätze.`]
  const cpuTypen = eins('cpu')?.ramTypen
  if (cpuTypen && !cpuTypen.includes(typ)) {
    return ['fehler', `Der Prozessor arbeitet nur mit ${cpuTypen.join(' oder ')}, das Mainboard nimmt aber ${typ}.`]
  }
  if (kits.some((k) => !k.typ)) return unbekannt('der Typ des Arbeitsspeichers')
  return ['ok', `Mainboard und Arbeitsspeicher sind beide ${typ}.`]
}

export function ramPlaetze({ eins, alle }: Auswahl): Urteil {
  const board = eins('mainboard')
  const kits = alle('ram')
  if (!board || kits.length === 0) return null
  const riegel = summe(kits.map((k) => k.module))
  const gb = summe(kits.map((k) => k.gbGesamt))
  if (riegel !== null && board.ramPlaetze !== null && riegel > board.ramPlaetze) {
    return ['fehler', `Es sind ${riegel} RAM-Riegel geplant, das Mainboard hat nur ${board.ramPlaetze} Plätze.`]
  }
  if (gb !== null && board.ramMaxGb !== null && gb > board.ramMaxGb) {
    return ['fehler', `Es sind ${gb} GB Arbeitsspeicher geplant, das Mainboard kann höchstens ${board.ramMaxGb} GB.`]
  }
  if (riegel === null) return unbekannt('die Anzahl der RAM-Riegel')
  if (gb === null) return unbekannt('die Größe des Arbeitsspeichers')
  if (board.ramPlaetze === null) return unbekannt('die Anzahl der RAM-Plätze am Mainboard')
  if (board.ramMaxGb === null) return unbekannt('die größte RAM-Menge des Mainboards')
  return ['ok', `Belegt sind ${riegel} von ${board.ramPlaetze} RAM-Plätzen, möglich wären bis zu ${board.ramMaxGb} GB.`]
}

export function kuehlung({ eins }: Auswahl): Urteil {
  const [cpu, kuehler] = [eins('cpu'), eins('kuehler')]
  if (!cpu) return null
  if (!kuehler) {
    if (cpu.kuehlerDabei === null) return unbekannt('ob dem Prozessor ein Kühler beiliegt,')
    return cpu.kuehlerDabei
      ? ['ok', 'Dem Prozessor liegt ein passender Kühler bei.']
      : ['fehler', 'Dem Prozessor liegt kein Kühler bei. Ohne Kühler darf der PC nicht eingeschaltet werden.']
  }
  if (!cpu.sockel) return unbekannt('der Sockel des Prozessors')
  if (!kuehler.sockel) return unbekannt('für welche Sockel der Kühler gemacht ist,')
  if (!kuehler.sockel.includes(cpu.sockel)) {
    return ['fehler', `Der Kühler passt auf ${kuehler.sockel.join(', ')}, der Prozessor hat aber ${cpu.sockel}.`]
  }
  const last = cpuHoechstlast(cpu)
  if (last === null) return unbekannt('der Verbrauch des Prozessors')
  if (kuehler.maxTdpW === null) return unbekannt('die Kühlleistung des Kühlers')
  return kuehler.maxTdpW >= last
    ? ['ok', `Der Kühler passt auf den Sockel ${cpu.sockel} und schafft ${kuehler.maxTdpW} W, der Prozessor braucht höchstens rund ${last} W.`]
    : ['warnung', `Der Kühler schafft ${kuehler.maxTdpW} W, der Prozessor kann aber rund ${last} W brauchen. Er wird unter Last langsamer und lauter.`]
}

export function m2({ eins, alle }: Auswahl): Urteil {
  const board = eins('mainboard')
  const ssds = alle('ssd')
  if (!board || ssds.length === 0) return null
  const sicher = ssds.filter((s) => s.anschluss?.startsWith('m2')).length
  const offen = ssds.filter((s) => s.anschluss === null).length
  if (board.m2Plaetze !== null && sicher > board.m2Plaetze) {
    return ['fehler', `Es sind ${sicher} M.2-SSDs geplant, das Mainboard hat dafür nur ${board.m2Plaetze} Plätze.`]
  }
  if (sicher + offen === 0) return ['ok', 'Die SSD wird per SATA-Kabel angeschlossen und braucht keinen M.2-Platz.']
  if (board.m2Plaetze === null) return unbekannt('die Anzahl der M.2-Plätze am Mainboard')
  if (offen > 0) return unbekannt('der Anschluss der SSD')
  return ['ok', `Belegt sind ${sicher} von ${board.m2Plaetze} M.2-Plätzen am Mainboard.`]
}
