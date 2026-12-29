import { describe, expect, test } from 'vitest'
import { alsAntworten, entwurfSchema, leererEntwurf, mitAntworten, pruefeSchritt, schritte, type Entwurf } from '../src/logik/assistent'
import { antwortenSchema, leeresProdukt, leseEuro } from '../src/logik/modell'

describe('Budget lesen', () => {
  test.each([
    ['1500', 150000], ['1.500', 150000], ['1 500', 150000], ['1500 €', 150000], ['€ 1.500,-', 150000],
    ['1.500,50', 150050], ['1500,5', 150050], ['1500.50', 150050], ['1,500', 150000], ['12.500', 1250000],
  ])('„%s“ → %i Cent', (text, cent) => expect(leseEuro(text)).toBe(cent))

  test.each(['', '   ', 'viel', '-500', '0', '1.5.0', '99999999'])('„%s“ ist kein gültiges Budget', (text) => expect(leseEuro(text)).toBeNull())
})

const gaming = (g: Partial<Entwurf['gaming']> = {}): Entwurf => ({
  ...leererEntwurf, budget: '1.500', zwecke: ['gaming'], gaming: { ...leererEntwurf.gaming, spiele: ['cs2'], ...g },
})

describe('Schritte', () => {
  test('es kommen nur passende Folgefragen', () => {
    expect(schritte({ ...leererEntwurf, zwecke: ['gaming'] })).toEqual(['budget', 'vorhanden', 'zweck', 'gaming', 'vorlieben'])
    expect(schritte({ ...leererEntwurf, zwecke: ['office'] })).toEqual(['budget', 'vorhanden', 'zweck', 'office', 'vorlieben'])
    expect(schritte({ ...leererEntwurf, zwecke: ['gaming', 'office'] })).toHaveLength(6)
  })

  test('Weiter ist mit verständlichem Hinweis gesperrt, solange etwas fehlt', () => {
    expect(pruefeSchritt('budget', { ...gaming(), budget: '' })).toContain('Budget')
    expect(pruefeSchritt('budget', { ...gaming(), umfang: [] })).toContain('mindestens')
    expect(pruefeSchritt('zweck', { ...gaming(), zwecke: [] })).toContain('mindestens')
    expect(pruefeSchritt('gaming', gaming({ spiele: [] }))).toContain('Spiel')
    expect(pruefeSchritt('office', { ...gaming(), office: { ...leererEntwurf.office, programme: [] } })).toContain('Programm')
  })

  test('vollständige Schritte haben keinen Hinweis', () => {
    for (const s of schritte(gaming())) expect(pruefeSchritt(s, gaming())).toBeNull()
  })
})

describe('Antworten', () => {
  test('aus einem vollständigen Entwurf werden gültige Antworten', () => {
    const a = alsAntworten(gaming())
    expect(antwortenSchema.safeParse(a).success).toBe(true)
    expect(a).toMatchObject({ budgetCent: 150000, office: null, gaming: { spiele: ['cs2'] } })
  })

  test('aus einem unvollständigen Entwurf wird nichts', () => {
    expect(alsAntworten(leererEntwurf)).toBeNull()
  })

  test('vorhandene Teile kommen fertig aus dem jetzigen Setup', () => {
    const maus = leeresProdukt('maus', 'Meine Maus')
    expect(alsAntworten({ ...gaming(), vorhanden: ['maus'] }, [maus])!.vorhanden).toEqual([maus])
  })
})

test('ein Entwurf übersteht das Speichern', () => {
  expect(entwurfSchema.parse(JSON.parse(JSON.stringify(gaming())))).toEqual(gaming())
})

test('eine übernommene Streichung landet auch im Assistenten, der Rest bleibt stehen', () => {
  const vorher: Entwurf = { ...gaming({ aufloesung: 'uhd' }), umfang: ['pc', 'monitor', 'headset'] }
  const antworten = { ...alsAntworten(vorher)!, umfang: ['pc' as const], gaming: { ...vorher.gaming, aufloesung: 'fhd' as const } }
  const nachher = mitAntworten(vorher, antworten)
  expect(nachher).toEqual({ ...vorher, umfang: ['pc'], gaming: { ...vorher.gaming, aufloesung: 'fhd' } })
  expect(alsAntworten(nachher)).toEqual(antworten)
})

test('ein erhöhtes Budget steht danach auch im Eingabefeld', () => {
  expect(mitAntworten(gaming(), { ...alsAntworten(gaming())!, budgetCent: 124907 }).budget).toBe('1.249,07')
})
