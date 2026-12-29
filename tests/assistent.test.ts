import { describe, expect, test } from 'vitest'
import { alsAntworten, ECKDATEN, entwurfSchema, leererEntwurf, leseEuro, mitAntworten, pruefeSchritt, schritte, type Entwurf } from '../src/logik/assistent'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { antwortenSchema, KATEGORIEN, produktSchema } from '../src/logik/modell'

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

  test('vorhandene Teile übernehmen bekannte Eckdaten, der Rest bleibt unbekannt', () => {
    const a = alsAntworten({ ...gaming(), vorhanden: [{ kategorie: 'cpu', name: '', eckdaten: { sockel: 'AM4', kerne: '6' } }] })!
    expect(a.vorhanden[0]).toMatchObject({ modell: 'Prozessor (vorhanden)', daten: { sockel: 'AM4', kerne: 6, tdpW: null } })
  })

  test('ein bekannter Prozessor bringt seine Daten aus dem Katalog mit', () => {
    const a = alsAntworten({ ...gaming(), vorhanden: [{ kategorie: 'cpu', name: '', eckdaten: { chip: 'ryzen-5-5600' } }] }, katalog)!
    // Ob ein Kühler da ist, weiß nur der Nutzer.
    expect(a.vorhanden[0]).toMatchObject({ preis: null, daten: { sockel: 'AM4', kerne: 6, tdpW: 65, kuehlerDabei: null } })
  })

  test('Unsinn in einem Zahlenfeld gilt als unbekannt', () => {
    const a = alsAntworten({ ...gaming(), vorhanden: [{ kategorie: 'netzteil', name: 'Altes', eckdaten: { watt: 'viel' } }] })!
    expect(a.vorhanden[0]).toMatchObject({ modell: 'Altes', daten: { watt: null } })
  })
})

test('jede angebotene Eckdaten-Antwort ergibt ein gültiges Produkt', () => {
  for (const kategorie of KATEGORIEN) {
    for (const frage of ECKDATEN[kategorie] ?? []) {
      for (const wert of frage.optionen?.map((o) => o.wert) ?? ['100']) {
        const a = alsAntworten({ ...gaming(), vorhanden: [{ kategorie, name: '', eckdaten: { [frage.feld]: wert } }] })!
        expect(produktSchema.safeParse(a.vorhanden[0]).success).toBe(true)
        expect((a.vorhanden[0]!.daten as Record<string, unknown>)[frage.feld], `${kategorie}.${frage.feld} = ${wert}`).not.toBeNull()
      }
    }
  }
})

test('ein Entwurf übersteht das Speichern', () => {
  expect(entwurfSchema.parse(JSON.parse(JSON.stringify(gaming())))).toEqual(gaming())
})

test('zu jedem auswählbaren Prozessor und jeder Grafikkarte gibt es Messdaten', () => {
  const chips = (k: 'cpu' | 'grafikkarte') => ECKDATEN[k]!.find((f) => f.feld === 'chip')!.optionen!.map((o) => o.wert)
  expect(chips('cpu').toSorted()).toEqual(fpsTabellen.prozessoren.map((p) => p.chip).toSorted())
  expect(chips('grafikkarte').toSorted()).toEqual(fpsTabellen.karten.map((p) => p.chip).toSorted())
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
