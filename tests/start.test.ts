import { describe, expect, test } from 'vitest'
import { bewerte, fuerBudget } from '../src/logik/empfehlung'
import { leeresSetup, setze } from '../src/logik/bauen'
import { leeresProdukt, type Setup } from '../src/logik/modell'
import { istLeer, leereSammlung, type Sammlung } from '../src/logik/setups'
import { BEISPIELE } from '../src/ui/beispiele'
import { zurStartseite } from '../src/ui/route'
import { GEHAEUSE, KARTEN, mitGehaeuse, mitKarte, upgradeBeispiel, vorschlag } from '../src/ui/start/proben'
import { welt } from '../src/ui/zustand'

const mitMaus = (s: Setup) => setze(s, { kategorie: 'maus', teil: { art: 'eigen', produkt: leeresProdukt('maus', 'Maus') } }, welt)
const teile = (s: Setup | null) => s?.positionen.map((p) => [p.id, p.menge, p.teil])

describe('Wer kommt auf die Startseite?', () => {
  const leer = leereSammlung()
  const mitPlan: Sammlung = { ...leer, plaene: [mitMaus(leer.plaene[0]!)] }
  const mitBestand: Sammlung = { ...leer, bestand: mitMaus(leer.bestand) }

  test('wer zum ersten Mal kommt', () => {
    expect(istLeer(leer)).toBe(true)
    expect(zurStartseite('', leer)).toBe(true)
  })

  test('wer schon etwas eingetragen hat, will gleich zu seinem Plan', () => {
    for (const s of [mitPlan, mitBestand]) {
      expect(istLeer(s)).toBe(false)
      expect(zurStartseite('', s)).toBe(false)
    }
  })

  test('ein Link führt immer dorthin, wo er hinzeigt', () => {
    for (const hash of ['#/', '#/jetzt', '#/geteilt/abc', '#/start']) expect(zurStartseite(hash, leer)).toBe(false)
  })
})

describe('Der Regler auf der Startseite', () => {
  const budgets = Array.from({ length: 16 }, (_, i) => 30000 + i * 30000)

  test.each(BEISPIELE.map((b) => [b.kurz, b.antworten] as const))('%s: bei jedem Budget steht ein Setup da, in dem alles passt', (_, antworten) => {
    for (const cent of budgets) {
      const s = vorschlag(antworten, cent)
      expect(s.budgetCent).toBe(cent)
      expect(s.positionen.length).toBeGreaterThan(0)
      expect(bewerte(s, welt).pruefungen.filter((p) => p.ergebnis !== 'ok'), `${cent}`).toEqual([])
    }
  })

  test.each(BEISPIELE.map((b) => [b.kurz, b.antworten] as const))('%s: die Vorschau beim Ziehen ist dasselbe wie das Ergebnis', (_, antworten) => {
    for (const von of [30000, 170000]) for (const cent of budgets.filter((_, i) => i % 3 === 0)) {
      expect(teile(fuerBudget(vorschlag(antworten, von), cent, welt)), `${von} auf ${cent}`).toEqual(teile(vorschlag(antworten, cent)))
    }
  })
})

describe('Die Beispiele zum Ausprobieren stimmen', () => {
  const schlecht = (s: Setup) => bewerte(s, welt).pruefungen.filter((p) => p.ergebnis !== 'ok')

  test('im kleinen Gehäuse ist nur die Grafikkarte zu lang, im größeren passt alles', () => {
    const [eng, weit] = GEHAEUSE
    expect(schlecht(mitGehaeuse(eng)).map((p) => [p.regel, p.ergebnis])).toEqual([['kartenlaenge', 'fehler']])
    expect(schlecht(mitGehaeuse(weit))).toEqual([])
  })

  test('jede stärkere Karte bringt in jedem Spiel mehr, geschätzt wird überall', () => {
    const von = KARTEN.map((id) => bewerte(mitKarte(id), welt).fps.map(({ schaetzung: s }) => (s.art === 'keine' ? 0 : s.von)))
    expect(von[0]!.length).toBeGreaterThan(1)
    expect(Math.min(...von[0]!)).toBeGreaterThan(0)
    for (let i = 1; i < von.length; i++) for (const [n, wert] of von[i]!.entries()) expect(wert).toBeGreaterThan(von[i - 1]![n]!)
  })

  test('zum alten PC gibt es einen Vorschlag mit Preis und Nutzen', () => {
    const { upgrade } = upgradeBeispiel()
    expect(upgrade?.id).toBe('grafikkarte')
    expect(upgrade?.preisCent).toBeGreaterThan(0)
    expect(upgrade?.nutzen.length).toBeGreaterThan(0)
  })

  test('ohne Budget und Namen ist ein Setup trotzdem nicht leer', () => {
    expect(istLeer({ ...leereSammlung(), plaene: [{ ...leeresSetup('plan', 'Traum-PC') }] })).toBe(false)
  })
})
