import type { Kategorie } from '../modell'
import { festplatten, laptopMonitor, monitorarm, taschenGroesse, tischbreite } from './arbeitsplatz'
import { bildausgabe, monitoranschluss } from './bild'
import { kartenlaenge, kuehlerhoehe, mainboardFormat, netzteilPlatz } from './gehaeuse'
import { kuehlung, m2, ramPlaetze, ramTyp, sockel } from './kern'
import { netzteil } from './strom'
import { auswahl, type Auswahl, type Pruefung, type Regel, type Teil, type Urteil } from './typen'

export { schaetzeLast } from './strom'
export { BILD_NAMEN } from './bild'
export type { Ergebnis, Pruefung, Regel, Teil } from './typen'

const REGELN: Record<Regel, { pruefe: (a: Auswahl) => Urteil; betrifft: Kategorie[] }> = {
  sockel: { pruefe: sockel, betrifft: ['cpu', 'mainboard'] },
  'ram-typ': { pruefe: ramTyp, betrifft: ['ram', 'mainboard', 'cpu'] },
  'ram-plaetze': { pruefe: ramPlaetze, betrifft: ['ram', 'mainboard'] },
  kuehlung: { pruefe: kuehlung, betrifft: ['cpu', 'kuehler'] },
  bildausgabe: { pruefe: bildausgabe, betrifft: ['cpu', 'grafikkarte'] },
  netzteil: { pruefe: netzteil, betrifft: ['netzteil', 'grafikkarte', 'cpu'] },
  'mainboard-format': { pruefe: mainboardFormat, betrifft: ['mainboard', 'gehaeuse'] },
  kartenlaenge: { pruefe: kartenlaenge, betrifft: ['grafikkarte', 'gehaeuse'] },
  kuehlerhoehe: { pruefe: kuehlerhoehe, betrifft: ['kuehler', 'gehaeuse'] },
  'netzteil-platz': { pruefe: netzteilPlatz, betrifft: ['netzteil', 'gehaeuse'] },
  m2: { pruefe: m2, betrifft: ['ssd', 'mainboard'] },
  monitoranschluss: { pruefe: monitoranschluss, betrifft: ['monitor', 'grafikkarte', 'mainboard'] },
  festplatten: { pruefe: festplatten, betrifft: ['festplatte', 'nas', 'gehaeuse', 'mainboard'] },
  'laptop-monitor': { pruefe: laptopMonitor, betrifft: ['laptop', 'monitor'] },
  'taschen-groesse': { pruefe: taschenGroesse, betrifft: ['laptop', 'tasche'] },
  tischbreite: { pruefe: tischbreite, betrifft: ['tisch', 'monitor'] },
  monitorarm: { pruefe: monitorarm, betrifft: ['zubehoer', 'monitor'] },
}

/** Unpraktisch, aber lösbar. Die Automatik darf so etwas vorschlagen, wenn das Budget nichts Besseres hergibt. */
export const WEICH: Regel[] = ['laptop-monitor', 'tischbreite', 'monitorarm']

const ALLE = Object.keys(REGELN) as Regel[]
/** Alle Regeln, die mindestens eine dieser Kategorien betreffen */
export const regelnZu = (kategorien: Kategorie[]): Regel[] => ALLE.filter((r) => REGELN[r].betrifft.some((k) => kategorien.includes(k)))

/** Prüft alle Teile gegeneinander. Regeln, die auf diese Teile nicht zutreffen, fehlen im Ergebnis. Mit `nur` zählen allein diese Regeln. */
export function pruefe(teile: Teil[], nur: Regel[] = ALLE): Pruefung[] {
  const a = auswahl(teile)
  return nur.flatMap((regel) => {
    const urteil = REGELN[regel].pruefe(a)
    if (!urteil) return []
    const [ergebnis, erklaerung] = urteil
    return [{ regel, ergebnis, erklaerung, betrifft: REGELN[regel].betrifft }]
  })
}
