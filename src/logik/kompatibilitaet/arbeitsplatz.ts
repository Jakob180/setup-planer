import { zahl } from '../modell'
import { bildzuordnung } from './bild'
import { summe, unbekannt, type Auswahl, type Urteil } from './typen'

const stueck = (n: number, eines: string, mehrere: string) => `${n} ${n === 1 ? eines : mehrere}`
/** „nur 2 Einschübe“, „nur 1 Einschub“ oder „keinen Einschub“ */
const nur = (n: number, kein: string, eines: string, mehrere: string) => (n <= 0 ? `${kein} ${eines}` : `nur ${stueck(n, eines, mehrere)}`)

export function festplatten({ eins, alle }: Auswahl): Urteil {
  const anzahl = alle('festplatte').length
  const [nas, gehaeuse, board] = [eins('nas'), eins('gehaeuse'), eins('mainboard')]
  const imPc = gehaeuse !== undefined || board !== undefined
  if (anzahl === 0 || (!nas && !imPc)) return null
  const platten = stueck(anzahl, 'Festplatte', 'Festplatten')
  const geplant = `Geplant ${anzahl === 1 ? 'ist' : 'sind'} ${platten}`
  if (nas && nas.schaechte === null) return unbekannt('wie viele Festplatten ins NAS passen,')
  const schaechte = nas?.schaechte ?? 0
  if (schaechte >= anzahl) return ['ok', `${geplant}, das NAS hat ${stueck(schaechte, 'Einschub', 'Einschübe')}.`]
  if (!imPc) return ['fehler', `${geplant}, das NAS hat aber ${nur(schaechte, 'keinen', 'Einschub', 'Einschübe')}.`]

  // Was nicht ins NAS passt, muss in den PC. Dort braucht jede Platte einen Einbauplatz und einen SATA-Anschluss.
  const uebrig = anzahl - schaechte
  const plaetze = gehaeuse?.festplattenPlaetze ?? null
  const sata = board?.sataPlaetze == null ? null : board.sataPlaetze - alle('ssd').filter((s) => s.anschluss === 'sata').length
  if (plaetze !== null && plaetze < uebrig) return ['fehler', `${geplant}, das Gehäuse hat aber ${nur(plaetze, 'keinen', 'Einbauplatz', 'Einbauplätze')}.`]
  if (sata !== null && sata < uebrig) return ['fehler', `${geplant}, am Mainboard ${sata <= 1 ? 'ist' : 'sind'} aber ${nur(sata, 'kein', 'SATA-Anschluss', 'SATA-Anschlüsse')} frei.`]
  if (plaetze === null) return unbekannt('wie viele Festplatten ins Gehäuse passen,')
  if (sata === null) return unbekannt('wie viele SATA-Anschlüsse das Mainboard hat,')
  return ['ok', `Für ${platten} ist Platz: Das Gehäuse hat ${stueck(plaetze, 'Einbauplatz', 'Einbauplätze')}, am Mainboard ${sata === 1 ? 'ist' : 'sind'} ${stueck(sata, 'SATA-Anschluss', 'SATA-Anschlüsse')} frei.`]
}

export function taschenGroesse({ eins, alle }: Auswahl): Urteil {
  const [laptop, taschen] = [eins('laptop'), alle('tasche')]
  if (!laptop || taschen.length === 0) return null
  if (laptop.zoll === null) return unbekannt('wie groß der Laptop ist,')
  if (taschen.some((t) => t.maxZoll === null)) return unbekannt('für welche Laptops die Tasche gemacht ist,')
  const kleinste = Math.min(...taschen.map((t) => t.maxZoll!))
  return laptop.zoll <= kleinste
    ? ['ok', `Der Laptop hat ${zahl(laptop.zoll)} Zoll, in die Tasche passen bis zu ${zahl(kleinste)} Zoll.`]
    : ['warnung', `Der Laptop hat ${zahl(laptop.zoll)} Zoll, die Tasche ist aber nur für höchstens ${zahl(kleinste)} Zoll gemacht. Miss vor dem Kauf nach.`]
}

export function laptopMonitor({ eins, alle }: Auswahl): Urteil {
  const [laptop, monitore] = [eins('laptop'), alle('monitor')]
  if (!laptop || monitore.length === 0 || eins('mainboard') || eins('grafikkarte')) return null
  if (alle('zubehoer').some((z) => z.art === 'dockingstation')) return ['ok', 'Die Monitore lassen sich über die Dockingstation anschließen.']
  if (!laptop.bildAusgaenge) return unbekannt('welche Bildanschlüsse der Laptop hat,')
  if (monitore.some((m) => !m.anschluesse)) return unbekannt('welche Anschlüsse der Monitor hat,')
  const z = bildzuordnung(laptop.bildAusgaenge, monitore.map((m) => m.anschluesse!))
  if (z.zuWenig) return ['warnung', `Es sind ${monitore.length} Monitore geplant, der Laptop hat aber nur ${z.ausgaenge} ${z.ausgaenge === 1 ? 'Bildanschluss' : 'Bildanschlüsse'}. Dafür brauchst du eine Dockingstation.`]
  return z.passt
    ? ['ok', `${monitore.length === 1 ? 'Der Monitor lässt' : 'Die Monitore lassen'} sich direkt an den Laptop anschließen (${z.namenAusgaenge}).`]
    : ['warnung', `Nur mit Adapter oder Dockingstation: ${z.namenAusgaenge} am Laptop und ${z.namenEingaenge} am Monitor passen nicht direkt zusammen.`]
}

/** Breite eines Bildschirms im üblichen Format 16:9. Der Rahmen macht nur wenige Millimeter aus. */
const CM_PRO_ZOLL = (2.54 * 16) / Math.hypot(16, 9)

export function tischbreite({ eins, alle }: Auswahl): Urteil {
  const [tisch, monitore] = [eins('tisch'), alle('monitor')]
  if (!tisch || monitore.length === 0) return null
  if (tisch.breiteCm === null) return unbekannt('wie breit der Tisch ist,')
  const zoll = summe(monitore.map((m) => m.zoll))
  if (zoll === null) return unbekannt('wie groß die Monitore sind,')
  const breite = Math.round(zoll * CM_PRO_ZOLL)
  const wer = monitore.length === 1 ? 'Der Monitor ist' : `Die ${monitore.length} Monitore sind nebeneinander`
  return breite <= tisch.breiteCm
    ? ['ok', `${wer} rund ${breite} cm breit, der Tisch hat ${tisch.breiteCm} cm.`]
    : ['warnung', `${wer} rund ${breite} cm breit, der Tisch hat aber nur ${tisch.breiteCm} cm. Übereinander oder schräg gestellt geht es sich eher aus.`]
}

export function monitorarm({ alle }: Auswahl): Urteil {
  const arme = alle('zubehoer').filter((z) => z.art === 'monitorarm')
  const monitore = alle('monitor')
  if (arme.length === 0 || monitore.length === 0) return null
  if (arme.some((a) => a.maxZoll === null)) return unbekannt('welche Monitore der Monitorarm trägt,')
  if (monitore.some((m) => m.zoll === null)) return unbekannt('wie groß die Monitore sind,')
  const traegt = Math.min(...arme.map((a) => a.maxZoll!))
  const kleinster = Math.min(...monitore.map((m) => m.zoll!))
  return kleinster <= traegt
    ? ['ok', `Der Monitorarm trägt bis zu ${zahl(traegt)} Zoll. Ob dein Monitor hinten die nötigen Schraublöcher (VESA) hat, steht nicht in unseren Daten.`]
    : ['warnung', `Der Monitorarm trägt bis zu ${zahl(traegt)} Zoll, der Monitor hat aber ${zahl(kleinster)} Zoll.`]
}
