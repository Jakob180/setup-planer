import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { entferne, fixiere, leeresSetup, setzeMenge, setzePrivat } from '../src/logik/bauen'
import { bewerte, empfehle, fuerBudget, type Welt } from '../src/logik/empfehlung'
import type { Setup } from '../src/logik/modell'
import { gamingAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const e = empfehle({ ...gamingAntworten, umfang: ['pc', 'monitor', 'maus'], gaming: { spiele: ['cyberpunk'], aufloesung: 'wqhd', zielFps: 144, grafik: 'hoch' } }, welt)
if (e.art !== 'ok') throw new Error(e.art)
const plan: Setup = { ...e.setup, id: 'p7', name: 'Mein Rechner' }
const teile = (s: Setup) => s.positionen.map((p) => [p.id, p.teil])

describe('Dasselbe Setup für ein anderes Budget', () => {
  test('stellt neu zusammen, bleibt im Budget und behält Name und Kennung', () => {
    const mehr = fuerBudget(plan, 250000, welt)!
    expect(mehr).toMatchObject({ id: 'p7', name: 'Mein Rechner', budgetCent: 250000 })
    expect(mehr.antworten?.budgetCent).toBe(250000)
    expect(teile(mehr)).not.toEqual(teile(plan))
    const b = bewerte(mehr, welt)
    expect(b.restCent).toBeGreaterThanOrEqual(0)
    expect(b.nutzen).toBeGreaterThan(bewerte(plan, welt).nutzen)
  })

  test('was festgelegt ist, bleibt stehen', () => {
    const fest = fixiere(plan, 'grafikkarte', true, welt)
    const karte = fest.positionen.find((p) => p.id === 'grafikkarte')
    for (const budget of [60000, 250000]) expect(fuerBudget(fest, budget, welt)!.positionen.find((p) => p.id === 'grafikkarte')?.teil).toEqual(karte?.teil)
  })

  test('reicht das Budget nicht, kommt das günstigste Setup, und es fehlt sichtbar Geld', () => {
    const arm = fuerBudget(plan, 30000, welt)!
    expect(arm.budgetCent).toBe(30000)
    expect(bewerte(arm, welt).restCent).toBeLessThan(0)
    expect(bewerte(arm, welt).preisCent).toBeLessThan(bewerte(plan, welt).preisCent)
  })

  test('hin und wieder zurück ergibt denselben Plan', () => {
    const hin = fuerBudget(plan, 90000, welt)!
    expect(teile(fuerBudget(hin, plan.budgetCent!, welt)!)).toEqual(teile(plan))
  })

  test('bringt mehr Geld nichts, bleiben die Teile gleich und es bleibt mehr übrig', () => {
    const genug = empfehle(gamingAntworten, welt)
    if (genug.art !== 'ok') throw new Error(genug.art)
    const mehr = fuerBudget(genug.setup, 400000, welt)!
    expect(teile(mehr)).toEqual(teile(genug.setup))
    expect(bewerte(mehr, welt).restCent).toBeGreaterThan(200000)
  })

  test('was entfernt wurde, kommt nicht zurück, und die gewählte Anzahl bleibt', () => {
    const anders = setzeMenge(entferne(plan, 'maus', welt), 'monitor', 2, welt)
    for (const budget of [90000, 300000]) {
      const neu = fuerBudget(anders, budget, welt)!
      expect(neu.positionen.some((p) => p.kategorie === 'maus')).toBe(false)
      expect(neu.positionen.find((p) => p.id === 'monitor')?.menge).toBe(2)
    }
  })

  test('eine Notiz bleibt am Teil, solange es dasselbe Teil ist', () => {
    const mitNotiz = setzePrivat(plan, 'maus', { notiz: 'die gibt es im Geschäft ums Eck' })
    const neu = fuerBudget(mitNotiz, plan.budgetCent!, welt)!
    const maus = (s: Setup) => s.positionen.find((p) => p.id === 'maus')
    expect(maus(neu)?.teil).toEqual(maus(plan)?.teil)
    expect(maus(neu)?.privat?.notiz).toBe('die gibt es im Geschäft ums Eck')
  })

  test('ohne Angaben aus dem Assistenten gibt es nichts, wonach wir aussuchen könnten', () => {
    expect(fuerBudget(leeresSetup('x', 'X'), 100000, welt)).toBeNull()
  })
})
