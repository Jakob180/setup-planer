import { fehlt } from '../logik/bauen'
import { PC_TEILE, type Kategorie, type Setup } from '../logik/modell'

/** Alles, was zu einem Setup gehören kann, so geordnet, wie es auf der Seite steht */
export const ALLE_GRUPPEN: { name: string; kategorien: Kategorie[] }[] = [
  { name: 'PC oder Laptop', kategorien: [...PC_TEILE, 'laptop'] },
  { name: 'Schreibtisch', kategorien: ['monitor', 'tastatur', 'maus', 'headset', 'webcam', 'mikrofon', 'lautsprecher'] },
  { name: 'Möbel und Licht', kategorien: ['tisch', 'stuhl', 'licht'] },
  { name: 'Netzwerk und Speicher', kategorien: ['netzwerk', 'nas', 'festplatte'] },
  { name: 'Software und Zubehör', kategorien: ['betriebssystem', 'tasche', 'kabel', 'zubehoer'] },
]

/** Nur beim selbst gebauten PC nötig. Ein Laptop oder NAS bringt das mit. */
const NUR_PC: Kategorie[] = [...PC_TEILE, 'betriebssystem']
/** Diese Plätze sind immer zu sehen, auch leer. */
const UEBLICH: Kategorie[] = [...NUR_PC, 'monitor', 'tastatur', 'maus', 'headset']

/** `zeilen` stehen als Platz in der Liste, `weitere` nur als kleiner Knopf darunter. */
export type Gruppe = { name: string; zeilen: Kategorie[]; weitere: Kategorie[] }

export function gruppen(setup: Setup): Gruppe[] {
  const da = new Set(setup.positionen.map((p) => p.kategorie))
  const noetig = fehlt(setup)
  const ohnePc = (da.has('laptop') || da.has('nas')) && !PC_TEILE.some((k) => da.has(k))
  const istZeile = (k: Kategorie) => da.has(k) || noetig.includes(k) || (UEBLICH.includes(k) && !(ohnePc && NUR_PC.includes(k)))
  return ALLE_GRUPPEN.map(({ name, kategorien }, i) => ({
    name: i > 0 ? name : !ohnePc ? 'PC' : da.has('laptop') ? 'Laptop' : name,
    zeilen: kategorien.filter(istZeile),
    weitere: kategorien.filter((k) => !istZeile(k)),
  }))
}

/** Positionsnummern in der Reihenfolge der Liste. Dieselben stehen in der Zeichnung. */
export function nummern(setup: Setup): Map<string, number> {
  const reihe = ALLE_GRUPPEN.flatMap((g) => g.kategorien).flatMap((k) => setup.positionen.filter((p) => p.kategorie === k))
  return new Map(reihe.map((p, i) => [p.id, i + 1]))
}
