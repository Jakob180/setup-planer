import { fehlt } from '../bauen'
import type { Bewertung } from '../empfehlung'
import type { Pruefung, Regel } from '../kompatibilitaet'
import { KATEGORIE_NAMEN, PC_TEILE, type Kategorie, type Setup, type Spiel, type Zweck } from '../modell'

/** Was der Bildschirm zeigt: ein Spiel mit geschätztem FPS-Bereich oder ein Muster, das zum Zweck passt */
export type Bild = { art: 'spiel'; spiel: Spiel; von: number; bis: number } | { art: 'muster'; zweck: Zweck | null }

export type Betrieb = {
  /** `null`, solange kein einziges PC-Teil dabei ist */
  pc: boolean | null
  laptop: boolean | null
  /** Kommt am Monitor ein Bild an? */
  monitor: boolean
  fehlt: Kategorie[]
  /** Teile, die an einem Fehler oder einer Warnung beteiligt sind */
  stoert: Partial<Record<Kategorie, 'fehler' | 'warnung'>>
  bild: Bild | null
}

/** Der PC läuft, aber am Monitor kommt nichts an. */
const NUR_BILD: Regel[] = ['bildausgabe', 'monitoranschluss']
/** Ärgerlich, aber zum Einschalten egal */
const OHNE_EINFLUSS: Regel[] = [...NUR_BILD, 'laptop-monitor', 'taschen-groesse', 'tischbreite', 'monitorarm', 'festplatten']

/**
 * Würde das so laufen? Grundlage sind nur die Prüfungen, die auch in der Liste stehen. Was sich nicht prüfen lässt,
 * schaltet nichts aus, steht dort aber als "nicht prüfbar".
 */
export function betrieb(setup: Setup, { pruefungen, fps }: Pick<Bewertung, 'pruefungen' | 'fps'>): Betrieb {
  const da = new Set(setup.positionen.map((p) => p.kategorie))
  const fehler = pruefungen.filter((p) => p.ergebnis === 'fehler').map((p) => p.regel)
  const ohne = fehlt(setup)

  const pc = PC_TEILE.some((k) => da.has(k)) ? !ohne.some((k) => PC_TEILE.includes(k)) && fehler.every((r) => OHNE_EINFLUSS.includes(r)) : null
  const laptop = da.has('laptop') || null
  const monitor = pc === null ? laptop === true && !fehler.includes('laptop-monitor') : pc && !fehler.some((r) => NUR_BILD.includes(r))

  const stoert: Betrieb['stoert'] = {}
  for (const { ergebnis, betrifft } of pruefungen) {
    if (ergebnis !== 'fehler' && ergebnis !== 'warnung') continue
    for (const k of betrifft) if (da.has(k) && stoert[k] !== 'fehler') stoert[k] = ergebnis
  }
  return { pc, laptop, monitor, fehlt: ohne, stoert, bild: monitor || laptop ? bildFuer(setup, pc ? fps : []) : null }
}

function bildFuer(setup: Setup, fps: Bewertung['fps']): Bild {
  for (const { spiel, schaetzung: s } of fps) if (s.art !== 'keine') return { art: 'spiel', spiel, von: s.von, bis: s.bis }
  return { art: 'muster', zweck: setup.antworten?.zwecke[0] ?? null }
}

const aufzaehlung = new Intl.ListFormat('de', { type: 'conjunction' })

/** Derselbe Stand als Satz. `null`, wenn es nichts zu sagen gibt. Fehler und Warnungen selbst stehen in den Prüfungen. */
export function lagesatz(setup: Setup, { pc, laptop, monitor, fehlt: ohne }: Betrieb, pruefungen: Pruefung[]): string | null {
  const gibt = (e: Pruefung['ergebnis']) => pruefungen.some((p) => p.ergebnis === e)
  const hatMonitor = setup.positionen.some((p) => p.kategorie === 'monitor')
  if (ohne.length > 0) {
    const was = ohne.length > 3 ? `Es fehlen noch ${ohne.length} Teile.` : `Es ${ohne.length === 1 ? 'fehlt' : 'fehlen'}: ${aufzaehlung.format(ohne.map((k) => KATEGORIE_NAMEN[k]))}.`
    return `Noch nicht vollständig. ${was}`
  }
  if (pc === false) return 'So würde der PC nicht starten.'
  if (pc === null && laptop === null) return hatMonitor ? 'Für ein Bild fehlt noch ein PC oder ein Laptop.' : null
  if (hatMonitor && !monitor) return `Der ${pc ? 'PC' : 'Laptop'} startet, aber am Monitor kommt kein Bild an.`
  if (gibt('fehler') || gibt('warnung')) return `Der ${pc ? 'PC' : 'Laptop'} startet, aber schau dir das an:`
  if (gibt('nicht-pruefbar')) return 'Soweit wir es prüfen können, passt alles zusammen.'
  return pruefungen.length > 0 ? 'Alles passt zusammen.' : null
}
