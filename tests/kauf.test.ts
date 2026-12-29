import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { ausKauf, festeFuerPlan, leeresSetup, setze, setzeMenge, setzePrivat, setzeStatus, uebernimm } from '../src/logik/bauen'
import { bewerte, empfehle, guenstiger, type Welt } from '../src/logik/empfehlung'
import { istDatum, jahreSpaeter, kaufstand, kostenVon } from '../src/logik/kauf'
import { leeresProdukt, leereNotizen, setupSchema, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'
import { gamingAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const alle = (k: Kategorie) => katalog.filter((p) => p.kategorie === k && p.preis).toSorted((x, y) => x.preis!.cent - y.preis!.cent)
const ausKatalog = (p: Produkt) => ({ kategorie: p.kategorie, teil: { art: 'katalog' as const, produktId: p.id } })
const position = (s: Setup, id: string) => s.positionen.find((p) => p.id === id)!
const [maus] = alle('maus')
const [ssd] = alle('ssd')
const [karte] = alle('grafikkarte')
const cent = (p: Produkt | undefined) => p!.preis!.cent
const einkauf = setze(setze(setze(leeresSetup('plan', 'Mein Plan'), ausKatalog(maus!), welt), ausKatalog(ssd!), welt), ausKatalog(karte!), welt)
const empfohlen = (() => {
  const e = empfehle({ ...gamingAntworten, budgetCent: 200000 }, welt)
  if (e.art !== 'ok') throw new Error(e.art)
  return e.setup
})()

describe('Was eine Position kostet', () => {
  const kosten = (s: Setup, id: string, p: Produkt) => kostenVon(position(s, id), p)

  test('gewollt der Preis mal Menge, vorhanden nichts', () => {
    expect(kosten(setzeMenge(einkauf, 'ssd', 2, welt), 'ssd', ssd!)).toBe(2 * cent(ssd))
    expect(kosten(setzeStatus(einkauf, 'maus', 'habe', welt), 'maus', maus!)).toBe(0)
  })

  test.each(['bestellt', 'gekauft'] as const)('%s der bezahlte Betrag für alle Stück, ohne Betrag vorerst der Preis', (status) => {
    const s = setzeStatus(setzeMenge(einkauf, 'ssd', 2, welt), 'ssd', status, welt)
    expect(kosten(s, 'ssd', ssd!)).toBe(2 * cent(ssd))
    expect(kosten(setzePrivat(s, 'ssd', { bezahltCent: 9900 }), 'ssd', ssd!)).toBe(9900)
    expect(kosten(setzePrivat(s, 'ssd', { bezahltCent: 0 }), 'ssd', ssd!)).toBe(0)
  })

  test('wieder auf „will ich“ gestellt zählt der Preis, der Betrag bleibt aber gemerkt', () => {
    const s = setzeStatus(setzePrivat(setzeStatus(einkauf, 'maus', 'gekauft', welt), 'maus', { bezahltCent: 100 }), 'maus', 'will', welt)
    expect(kosten(s, 'maus', maus!)).toBe(cent(maus))
    expect(position(s, 'maus').privat?.bezahltCent).toBe(100)
  })

  test('ohne Preis und ohne Betrag ist es unbekannt', () => {
    expect(kostenVon(position(einkauf, 'maus'), leeresProdukt('maus', 'Maus'))).toBeNull()
  })
})

describe('Budget gegen bezahlt', () => {
  const gekauft = setzePrivat(setzeStatus(einkauf, 'maus', 'gekauft', welt), 'maus', { bezahltCent: 1500 })

  test('zählt Bezahltes, Offenes und fehlende Beträge getrennt', () => {
    const s = setzeStatus(gekauft, 'ssd', 'bestellt', welt)
    expect(kaufstand(s, welt)).toEqual({ bezahltCent: 1500, offenCent: cent(ssd) + cent(karte), erledigt: 2, gesamt: 3, ohneBetrag: 1 })
  })

  test('Vorhandenes gehört nicht zum Einkauf', () => {
    expect(kaufstand(setzeStatus(gekauft, 'ssd', 'habe', welt), welt)).toMatchObject({ gesamt: 2, erledigt: 1, offenCent: cent(karte) })
  })

  test('Gesamtpreis und Restbudget rechnen mit dem bezahlten Betrag', () => {
    const b = bewerte({ ...gekauft, budgetCent: 100_000 }, welt)
    expect(b.preisCent).toBe(1500 + cent(ssd) + cent(karte))
    expect(b.restCent).toBe(100_000 - b.preisCent)
    const { bezahltCent, offenCent } = kaufstand(gekauft, welt)
    expect(bezahltCent + offenCent).toBe(b.preisCent)
  })

  test('ein bezahltes Teil ohne Preis fehlt nicht mehr in der Summe', () => {
    const ohne = setze(leeresSetup('plan', 'Plan'), { kategorie: 'maus', teil: { art: 'eigen', produkt: leeresProdukt('maus', 'Maus X') } }, welt)
    expect(bewerte(ohne, welt).ohnePreis).toEqual(['Maus X'])
    const bezahlt = setzePrivat(setzeStatus(ohne, 'maus', 'gekauft', welt), 'maus', { bezahltCent: 2000 })
    expect(bewerte(bezahlt, welt)).toMatchObject({ preisCent: 2000, ohnePreis: [] })
  })
})

describe('Status', () => {
  test('„habe ich“ sagt, dass nichts anfällt, und gilt beim Neuplanen als vorhanden', () => {
    const s = setzeStatus(empfohlen, 'ssd', 'habe', welt)
    expect(position(s, 'ssd').begruendung).toMatch(/Hast du schon/)
    expect(s.antworten!.vorhanden.map((p) => p.kategorie)).toEqual(['ssd'])
  })

  test('zurück auf „will ich“ kommt die Begründung wieder', () => {
    const s = setzeStatus(setzeStatus(empfohlen, 'ssd', 'habe', welt), 'ssd', 'will', welt)
    expect(s).toEqual(empfohlen)
  })

  test('jeder Stand lässt sich speichern und wieder laden', () => {
    const s = setzePrivat(setzeStatus(empfohlen, 'ssd', 'gekauft', welt), 'ssd', { bezahltCent: 1, kaufdatum: '2027-01-03', haendler: 'Shop', garantieEnde: '2029-01-03', notiz: 'Rechnung im Mail' })
    expect(setupSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('Private Angaben', () => {
  test('ergänzen einander, und ist alles leer, verschwindet der Block', () => {
    const s = setzePrivat(setzePrivat(einkauf, 'maus', { notiz: 'leise' }), 'maus', { haendler: 'Shop' })
    expect(position(s, 'maus').privat).toEqual({ ...leereNotizen, notiz: 'leise', haendler: 'Shop' })
    expect(setzePrivat(s, 'maus', { notiz: null, haendler: null })).toEqual(einkauf)
  })

  test('„Günstiger“ lässt Bestelltes stehen und behält die Notiz bei Teilen, die bleiben', () => {
    let s = setzeStatus(empfohlen, 'grafikkarte', 'bestellt', welt)
    for (const p of s.positionen) s = setzePrivat(s, p.id, { notiz: `Notiz ${p.id}` })
    const schritt = guenstiger(s, welt)!
    const getauscht = schritt.aenderungen.map((a) => a.platz)
    expect(getauscht).not.toContain('grafikkarte')
    for (const p of schritt.setup.positionen) expect(p.privat?.notiz, p.id).toBe(getauscht.includes(p.id) ? undefined : `Notiz ${p.id}`)
  })

  test('der Assistent rechnet mit dem bezahlten Betrag', () => {
    const feste = festeFuerPlan(setzePrivat(setzeStatus(empfohlen, 'grafikkarte', 'gekauft', welt), 'grafikkarte', { bezahltCent: 0 }), leeresSetup('bestand', 'Jetzt'), [], true)
    const billig = empfehle({ ...gamingAntworten, budgetCent: bewerte(empfohlen, welt).preisCent - cent(karte) }, welt, feste)
    expect(billig.art).toBe('ok')
  })
})

describe('Bestelltes und Gekauftes beim Neuplanen', () => {
  const plan = setzeStatus(setze(empfohlen, ausKatalog(alle('maus')[0]!), welt), 'grafikkarte', 'gekauft', welt)
  const ids = (p: { id: string }[]) => p.map((x) => x.id).toSorted()

  test('bleibt auch dann, wenn man sonst alles neu will', () => {
    expect(ids(festeFuerPlan(plan, leeresSetup('bestand', 'Jetzt'), [], false))).toEqual(['grafikkarte'])
    expect(ids(festeFuerPlan(plan, leeresSetup('bestand', 'Jetzt'), [], true))).toEqual(['grafikkarte', 'maus'])
  })

  test('geht vor einem alten Teil derselben Art', () => {
    const bestand = setze(leeresSetup('bestand', 'Jetzt'), { ...ausKatalog(alle('grafikkarte')[1]!), status: 'habe' }, welt)
    expect(ids(festeFuerPlan(plan, bestand, ['grafikkarte'], false))).toEqual(['grafikkarte'])
  })
})

describe('Gekauftes ins jetzige Setup übernehmen', () => {
  const gekauft = setzePrivat(setzeStatus(einkauf, 'maus', 'gekauft', welt), 'maus', { bezahltCent: 1500, garantieEnde: '2029-01-03' })
  const bestand = leeresSetup('bestand', 'Jetziges Setup')

  test('Teil und Kaufdaten kommen mit, der Gebrauchtwert ist noch offen', () => {
    const s = ausKauf(bestand, position(gekauft, 'maus'), welt)
    expect(s.positionen).toMatchObject([{ id: 'maus', status: 'habe', teil: { produktId: maus!.id }, privat: { bezahltCent: 1500, garantieEnde: '2029-01-03', wertCent: null } }])
  })

  test('ersetzt das alte Teil derselben Art', () => {
    const alt = setze(bestand, { ...ausKatalog(alle('grafikkarte')[1]!), status: 'habe' }, welt)
    expect(ausKauf(alt, position(einkauf, 'grafikkarte'), welt).positionen).toMatchObject([{ id: 'grafikkarte', teil: { produktId: karte!.id } }])
  })

  test('ein weiterverwendetes Teil im Plan bleibt mit dem jetzigen Setup verbunden', () => {
    const b = ausKauf(bestand, position(gekauft, 'maus'), welt)
    expect(uebernimm(leeresSetup('plan-2', 'Neu'), position(b, 'maus'), welt).positionen).toMatchObject([{ id: 'habe-maus', status: 'habe' }])
    expect(JSON.stringify(uebernimm(leeresSetup('plan-2', 'Neu'), position(b, 'maus'), welt))).not.toContain('1500')
  })
})

test('zwei Jahre später, auch vom 29. Februar aus', () => {
  expect(jahreSpaeter('2027-01-03', 2)).toBe('2029-01-03')
  expect(jahreSpaeter('2028-02-29', 2)).toBe('2030-02-28')
  expect(jahreSpaeter('2028-02-29', 4)).toBe('2032-02-29')
})

test.each([
  ['2026-12-29', true], ['2028-02-29', true], ['2027-02-29', false], ['2026-13-01', false],
  // So etwas liefert das Datumsfeld, solange die Jahreszahl noch nicht fertig getippt ist oder eine Ziffer zu viel hat.
  ['0002-03-04', false], ['20277-03-04', false], ['', false],
])('%s ist als Kaufdatum brauchbar: %s', (text, ja) => expect(istDatum(text)).toBe(ja))
