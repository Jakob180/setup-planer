import { gleicheAb, leeresSetup } from '../bauen'
import type { Welt } from '../empfehlung'
import { freieId, type Setup } from '../modell'

export { ersetzeDurch, liesSicherung, machSicherung, nimmDazu, type Sicherung } from './sicherung'

/** Alles, was der Nutzer angelegt hat: beliebig viele Pläne, einer davon offen, und das jetzige Setup. */
export type Sammlung = { plaene: Setup[]; aktiv: string; bestand: Setup }

const PLAN = 'Mein Plan'
export const NAME_LAENGE = 60

export const leereSammlung = (): Sammlung => ({ plaene: [leeresSetup('plan', PLAN)], aktiv: 'plan', bestand: leeresSetup('bestand', 'Jetziges Setup') })

export const offenes = (s: Sammlung): Setup => s.plaene.find((p) => p.id === s.aktiv) ?? s.plaene[0]!

/** Leer und nie umbenannt. So ein Plan darf still verschwinden, sobald es einen anderen gibt. */
export const unberuehrt = (p: Setup) => p.positionen.length === 0 && p.budgetCent === null && p.gaming === null && /^Mein Plan( \d+)?$/.test(p.name)

/** Noch gar nichts eingetragen, weder geplant noch beim jetzigen Setup */
export const istLeer = (s: Sammlung) => s.plaene.every(unberuehrt) && s.bestand.positionen.length === 0

/** "Büro", "Büro 2", "Büro 3" … der erste Name, den es noch nicht gibt */
function freierName(name: string, vergeben: string[]): string {
  if (!vergeben.includes(name)) return name
  const stamm = name.replace(/ \d+$/, '')
  for (let n = 2; ; n++) if (!vergeben.includes(`${stamm} ${n}`)) return `${stamm} ${n}`
}

/** Fügt ein Setup hinzu und öffnet es. Ohne Angabe ein leeres. */
export function legeAn(s: Sammlung, neu: Setup = leeresSetup('plan', PLAN)): Sammlung {
  const plaene = s.plaene.filter((p) => !unberuehrt(p))
  const id = freieId('plan', plaene.map((p) => p.id))
  return { ...s, plaene: [...plaene, { ...neu, id, name: freierName(neu.name, plaene.map((p) => p.name)) }], aktiv: id }
}

/** Kaufdaten kommen mit: Die Kopie ist zum Durchspielen da, und bezahlt ist bezahlt. */
export function kopiere(s: Sammlung, id: string): Sammlung {
  const vorlage = s.plaene.find((p) => p.id === id)
  return vorlage ? legeAn(s, { ...vorlage, name: `${vorlage.name} Kopie` }) : s
}

export function benenne(s: Sammlung, id: string, eingabe: string): Sammlung {
  const name = eingabe.trim().slice(0, NAME_LAENGE).trim()
  return name ? { ...s, plaene: s.plaene.map((p) => (p.id === id ? { ...p, name } : p)) } : s
}

export const oeffne = (s: Sammlung, id: string): Sammlung => (s.plaene.some((p) => p.id === id) ? { ...s, aktiv: id } : s)

export function loesche(s: Sammlung, id: string): Sammlung {
  const i = s.plaene.findIndex((p) => p.id === id)
  const plaene = s.plaene.filter((p) => p.id !== id)
  if (plaene.length === 0) return { ...leereSammlung(), bestand: s.bestand }
  return { ...s, plaene, aktiv: s.aktiv === id ? plaene[Math.max(0, i - 1)]!.id : s.aktiv }
}

/** Setzt den neuen Stand eines Plans oder des jetzigen Setups ein. Pläne mit vorhandenen Teilen ziehen nach. */
export function aendereSetup(s: Sammlung, id: string, neu: Setup, welt: Welt): Sammlung {
  if (id === s.bestand.id) return { ...s, bestand: neu, plaene: s.plaene.map((p) => gleicheAb(p, neu, welt)) }
  return { ...s, plaene: s.plaene.map((p) => (p.id !== id ? p : neu.id === id ? neu : { ...neu, id })) }
}
