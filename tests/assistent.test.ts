import { describe, expect, test } from 'vitest'
import { alsAntworten, entwurfSchema, fragtNachGeraet, leererEntwurf, mitAntworten, nurNas, plantPc, pruefeSchritt, schritte, setzeUnterwegs, waehleZwecke, type Entwurf } from '../src/logik/assistent'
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
    // Immer in derselben Reihenfolge, egal, was zuerst angehakt wurde.
    expect(schritte({ ...leererEntwurf, zwecke: ['server', 'streaming', 'video', 'programmieren', 'schule'] }))
      .toEqual(['budget', 'vorhanden', 'zweck', 'schule', 'programmieren', 'video', 'streaming', 'server', 'vorlieben'])
  })

  test('Weiter ist mit verständlichem Hinweis gesperrt, solange etwas fehlt', () => {
    expect(pruefeSchritt('budget', { ...gaming(), budget: '' })).toContain('Budget')
    expect(pruefeSchritt('budget', { ...gaming(), umfang: [] })).toContain('mindestens')
    expect(pruefeSchritt('zweck', { ...gaming(), zwecke: [] })).toContain('mindestens')
    expect(pruefeSchritt('gaming', gaming({ spiele: [] }))).toContain('Spiel')
    expect(pruefeSchritt('office', { ...gaming(), office: { ...leererEntwurf.office, programme: [] } })).toContain('Programm')
    expect(pruefeSchritt('schule', { ...gaming(), schule: { ...leererEntwurf.schule, faecher: [] } })).toContain('mindestens')
    expect(pruefeSchritt('programmieren', { ...gaming(), programmieren: { ...leererEntwurf.programmieren, arten: [] } })).toContain('mindestens')
    expect(pruefeSchritt('video', { ...gaming(), video: { arten: [] } })).toContain('mindestens')
    expect(pruefeSchritt('server', { ...gaming(), server: { ...leererEntwurf.server, dienste: [] } })).toContain('mindestens')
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

test('Monitore und Stunden werden einmal gefragt und gelten für Büro und Programmieren', () => {
  const e: Entwurf = { ...leererEntwurf, budget: '1.500', zwecke: ['office', 'programmieren'], office: { ...leererEntwurf.office, monitore: 3, stundenProTag: 8 } }
  expect(alsAntworten(e)!.programmieren).toMatchObject({ monitore: 3, stundenProTag: 8 })
  expect(alsAntworten({ ...e, zwecke: ['programmieren'] })!.programmieren).toMatchObject({ monitore: 1, stundenProTag: 4 })
})

test('reicht ein NAS, fallen PC und Zubehör weg', () => {
  expect(nurNas({ ...leererEntwurf, zwecke: ['server'] })).toBe(true)
  expect(nurNas({ ...leererEntwurf, zwecke: ['server'], server: { ...leererEntwurf.server, geraet: 'pc' } })).toBe(false)
  expect(nurNas({ ...leererEntwurf, zwecke: ['server', 'office'] })).toBe(false)
  expect(nurNas(leererEntwurf)).toBe(false)
})

describe('PC oder Laptop', () => {
  const mit = (zwecke: Entwurf['zwecke'], rest: Partial<Entwurf> = {}): Entwurf => ({ ...leererEntwurf, budget: '1.500', zwecke, ...rest })
  const vorlieben = (v: Partial<Entwurf['vorlieben']>) => ({ ...leererEntwurf.vorlieben, ...v })

  test('wer für die Schule täglich unterwegs ist, bekommt den Laptop vorausgewählt', () => {
    const mitSchule = waehleZwecke(leererEntwurf, ['schule'])
    expect(mitSchule).toMatchObject({ zwecke: ['schule'], vorlieben: { geraet: 'laptop' } })
    expect(waehleZwecke({ ...leererEntwurf, schule: { faecher: ['texte'], unterwegs: false } }, ['schule']).vorlieben).toBeUndefined()
    // Danach zählt die eigene Wahl.
    const dochPc = { ...leererEntwurf, ...mitSchule, vorlieben: vorlieben({ geraet: 'pc' }) }
    expect(waehleZwecke(dochPc, ['schule', 'gaming']).vorlieben).toBeUndefined()
    expect(waehleZwecke({ ...leererEntwurf, ...mitSchule }, [])).toMatchObject({ vorlieben: { geraet: 'pc' } })
    expect(setzeUnterwegs(leererEntwurf, false)).toMatchObject({ schule: { unterwegs: false }, vorlieben: { geraet: 'pc' } })
    expect(setzeUnterwegs(leererEntwurf, true)).toMatchObject({ schule: { unterwegs: true }, vorlieben: { geraet: 'laptop' } })
  })

  test('für einen reinen Server stellt sich die Frage nicht', () => {
    expect(fragtNachGeraet(mit(['schule', 'server']))).toBe(true)
    expect(fragtNachGeraet(mit(['server']))).toBe(false)
    expect(fragtNachGeraet(mit(['gaming'], { umfang: ['monitor'] }))).toBe(false)
    expect(plantPc(mit(['server']))).toBe(false)
    expect(plantPc(mit(['server'], { server: { ...leererEntwurf.server, geraet: 'pc' }, vorlieben: vorlieben({ geraet: 'laptop' }) }))).toBe(true)
    expect(plantPc(mit(['office'], { vorlieben: vorlieben({ geraet: 'laptop' }) }))).toBe(false)
  })

  test('was nur für PCs gefragt wird, gilt beim Laptop nicht und bleibt trotzdem gemerkt', () => {
    const e = mit(['office'], { vorlieben: vorlieben({ geraet: 'laptop', leise: true, klein: true, wlan: false }) })
    const a = alsAntworten(e)!
    expect(a.vorlieben).toMatchObject({ geraet: 'laptop', leise: false, klein: false, wlan: true })
    expect(mitAntworten(e, a)).toEqual(e)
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
