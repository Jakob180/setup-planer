import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { PUNKTE_PRO_100_EURO } from '../src/logik/empfehlung/punkte'
import { bestes, kombinationen, leistung, machePlan, passt, preisDer, wunschPunkte, type Plan } from '../src/logik/empfehlung/suche'
import type { Belegung } from '../src/logik/empfehlung'
import type { Antworten } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const wert = (plan: Plan, b: Belegung) => leistung(plan, b) + wunschPunkte(plan, b) - (preisDer(plan, b) / 10_000) * PUNKTE_PRO_100_EURO

/** Ohne jede Abkürzung: alle Kombinationen, alle Regeln. Nur für kleine Kataloge. */
function stur(plan: Plan, budget: number, nurPreis: boolean): number | null {
  let bester: number | null = null
  for (const b of kombinationen(plan.bedarf.plaetze.map((p) => p.id), (id) => plan.erlaubt[id]!)) {
    const preis = preisDer(plan, b)
    if (preis > budget) continue
    const w = nurPreis ? -preis : wert(plan, b)
    if ((bester === null || w > bester) && passt(plan, b)) bester = w
  }
  return bester
}

const alles = { katalog, fps: fpsTabellen }
const JE_PLATZ = 3

/** Kleiner Katalog: je Platz ein paar Produkte, die den Bedarf erfüllen. Zufällig gewählt, aber bei gleichem Startwert immer dieselben. */
function auszug(a: Antworten, startwert: number): Plan {
  let x = startwert
  const zufall = () => (x = (x * 48_271) % 2_147_483_647) / 2_147_483_647
  const ids = new Set(Object.values(machePlan(a, alles, []).erlaubt).flatMap((liste) =>
    liste.flatMap((p) => (p ? [{ id: p.id, rang: zufall() }] : [])).toSorted((p, q) => p.rang - q.rang).slice(0, JE_PLATZ).map((p) => p.id)))
  return machePlan(a, { ...alles, katalog: katalog.filter((p) => ids.has(p.id)) }, [])
}

/** Die ersten Auszüge, aus denen überhaupt ein Setup entsteht. Sonst würde der Vergleich nichts prüfen. */
function brauchbare(a: Antworten, anzahl: number): Plan[] {
  const plaene: Plan[] = []
  for (let n = 1; n < 200 && plaene.length < anzahl; n++) {
    const plan = auszug(a, n * 7919)
    if (bestes(plan, Infinity)) plaene.push(plan)
  }
  return plaene
}
const wuensche = { leise: true, klein: true, rgb: 'nein', farbe: 'weiß', wlan: false, geraet: 'pc' } as const
const faelle: [string, Antworten][] = [
  ['Gaming', { ...gamingAntworten, gaming: { spiele: ['cs2', 'cyberpunk'], aufloesung: 'wqhd', zielFps: 144, grafik: 'hoch' } }],
  ['Gaming mit Wünschen', { ...gamingAntworten, vorlieben: wuensche }],
  ['Office', officeAntworten],
  ['Laptop mit Tasche', {
    ...gamingAntworten, umfang: ['pc', 'monitor', 'maus', 'tasche', 'betriebssystem'], zwecke: ['schule'], gaming: null,
    schule: { faecher: ['texte', 'programmieren'], unterwegs: true }, vorlieben: { ...gamingAntworten.vorlieben, geraet: 'laptop' },
  }],
  ['Server-PC mit zwei Festplatten', {
    ...gamingAntworten, umfang: ['pc'], zwecke: ['server'], gaming: null,
    server: { dienste: ['dateien', 'container'], speicherTb: 4, ausfallsicher: true, geraet: 'pc' },
  }],
]

describe('Die schnelle Suche findet dasselbe wie stures Ausprobieren', () => {
  for (const [name, a] of faelle) {
    const plaene = brauchbare(a, 3)
    test(`${name}: es gibt etwas zu vergleichen`, () => expect(plaene).toHaveLength(3))
    for (const [i, plan] of plaene.entries()) {
      test(`${name}, Auszug ${i + 1}`, { timeout: 60_000 }, () => {
        const billigstes = preisDer(plan, bestes(plan, Infinity, true)!)
        for (const budget of [billigstes - 1, billigstes, billigstes * 1.1, billigstes * 1.4, Infinity]) {
          const b = bestes(plan, budget)
          const soll = stur(plan, budget, false)
          expect(b === null ? null : wert(plan, b)).toEqual(soll === null ? null : expect.closeTo(soll, 6))
        }
        expect(billigstes).toBe(-stur(plan, Infinity, true)!)
      })
    }
  }
})
