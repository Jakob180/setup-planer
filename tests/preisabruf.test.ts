import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { katalog } from '../src/katalog'
import { auffaelligePreise, mitTagespreisen, tagespreiseSchema, type Tagespreis } from '../src/logik/preise'
import { liesPreis } from '../werkzeuge/preise/lies'
import { naechsterPreis } from '../werkzeuge/preise/regeln'
import { darfAbrufen } from '../werkzeuge/preise/robots'

const ADRESSE = 'https://www.alternate.at/Team-Group/RAM/html/product/1780731'
const seite = (...daten: unknown[]) => `<html><head>${daten.map((d) => `<script type="application/ld+json">${typeof d === 'string' ? d : JSON.stringify(d)}</script>`).join('')}</head></html>`
const angebot = (rest: Record<string, unknown> = {}) => ({ '@type': 'Offer', url: ADRESSE, priceCurrency: 'EUR', price: '131.9', itemCondition: 'NewCondition', availability: 'InStock', ...rest })
const produkt = (offers: unknown) => ({ '@context': 'https://www.schema.org', '@type': 'Product', name: 'RAM', offers })
const lies = (offers: unknown, adresse = ADRESSE) => liesPreis(seite(produkt(offers)), adresse)

describe('Preis aus der Produktseite lesen', () => {
  test('Alternate: Preis als Text, Lieferstatus ohne Adresse davor', () => {
    expect(lies(angebot())).toEqual({ cent: 13190, lieferbar: true })
    expect(lies(angebot({ price: '461.0', availability: 'OutOfStock' }))).toEqual({ cent: 46100, lieferbar: false })
  })

  test('Ikea: mehrere Blöcke, das Produkt steht nicht im ersten', () => {
    const ikea = 'https://www.ikea.com/at/de/p/torald-schreibtisch-weiss-90493955/'
    const html = seite({ '@type': 'BreadcrumbList' }, produkt(angebot({ url: ikea, price: '19.99', availability: 'https://schema.org/InStock' })))
    expect(liesPreis(html, ikea)).toEqual({ cent: 1999, lieferbar: true })
  })

  test('Microsoft: Sammelangebot, die Währung heißt dort anders', () => {
    const offers = { '@type': 'AggregateOffer', priceCurrency: 'EUR', offers: [{ availability: 'https://schema.org/InStock', currency: 'EUR', price: 145 }, { currency: 'EUR', price: 145 }] }
    expect(lies(offers, 'https://www.microsoft.com/de-at/d/windows-11-home/dg7gmgf0krt0')).toEqual({ cent: 14500, lieferbar: true })
  })

  test('steht nichts zum Lieferstatus da, bleibt er unbekannt', () => {
    expect(lies(angebot({ availability: undefined }))).toEqual({ cent: 13190, lieferbar: null })
  })

  test.each([
    ['keine Produktdaten', seite({ '@type': 'BreadcrumbList' })],
    ['kaputte Daten', seite('{"@type": "Product", ')],
    ['fremde Währung', seite(produkt(angebot({ priceCurrency: 'CHF' })))],
    ['gebraucht', seite(produkt(angebot({ itemCondition: 'https://schema.org/UsedCondition' })))],
    ['anderes Produkt', seite(produkt(angebot({ url: 'https://www.alternate.at/X/html/product/999' })))],
    ['Preis null', seite(produkt(angebot({ price: '0' })))],
    ['Preis nicht eindeutig', seite(produkt(angebot({ price: '1.299,00' })))],
    ['ohne Angebot', seite(produkt(undefined))],
  ])('%s ergibt keinen Preis', (_, html) => {
    expect(liesPreis(html, ADRESSE)).toBeNull()
  })
})

describe('neuen Preis übernehmen', () => {
  const alt: Tagespreis = { cent: 10000, datum: '2027-01-01', lieferbar: true }

  test('kleine Änderungen gelten sofort', () => {
    expect(naechsterPreis(alt, { cent: 11500, lieferbar: false }, '2027-01-02')).toEqual({ cent: 11500, datum: '2027-01-02', lieferbar: false })
  })

  test.each([5000, 20000])('ein Sprung auf %i Cent gilt erst, wenn er am nächsten Tag noch da ist', (cent) => {
    const erster = naechsterPreis(alt, { cent, lieferbar: true }, '2027-01-02')
    expect(erster).toEqual({ ...alt, auffaellig: { cent, datum: '2027-01-02' } })
    // Ein zweiter Lauf am selben Tag bestätigt nichts.
    expect(naechsterPreis(erster, { cent, lieferbar: true }, '2027-01-02')).toEqual(erster)
    expect(naechsterPreis(erster, { cent: cent + 100, lieferbar: true }, '2027-01-03')).toEqual({ cent: cent + 100, datum: '2027-01-03', lieferbar: true })
  })

  test('springt er jeden Tag woanders hin, bleibt der alte Preis', () => {
    const erster = naechsterPreis(alt, { cent: 20000, lieferbar: true }, '2027-01-02')
    expect(naechsterPreis(erster, { cent: 40000, lieferbar: true }, '2027-01-03')).toEqual({ ...alt, auffaellig: { cent: 40000, datum: '2027-01-03' } })
  })

  test('kehrt der Preis zurück, ist die Auffälligkeit weg', () => {
    const erster = naechsterPreis(alt, { cent: 20000, lieferbar: true }, '2027-01-02')
    expect(naechsterPreis(erster, { cent: 10000, lieferbar: true }, '2027-01-03')).toEqual({ cent: 10000, datum: '2027-01-03', lieferbar: true })
  })

  test('fehlt das Produkt auf der Seite, bleibt der alte Preis und es gilt als nicht lieferbar', () => {
    expect(naechsterPreis(alt, null, '2027-01-02')).toEqual({ ...alt, lieferbar: false })
  })
})

describe('robots.txt', () => {
  const alternate = 'User-agent: *\nAllow: /llms.txt\nDisallow: *.pdf\nDisallow: /rest/\n'
  test('Produktseiten sind erlaubt, gesperrte Bereiche nicht', () => {
    expect(darfAbrufen(alternate, '/Team-Group/RAM/html/product/1780731')).toBe(true)
    expect(darfAbrufen(alternate, '/rest/preis')).toBe(false)
    expect(darfAbrufen(alternate, '/a/b.pdf')).toBe(false)
  })

  test('sperrt der Shop alles oder die Produktseiten, rufen wir nichts ab', () => {
    expect(darfAbrufen('User-agent: *\nDisallow: /', '/x')).toBe(false)
    expect(darfAbrufen('User-agent: *\nDisallow: /*/product/', '/a/html/product/1')).toBe(false)
  })

  test('Regeln für andere Programme gelten nicht für uns, die genauere Regel gewinnt', () => {
    expect(darfAbrufen('User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow:', '/x')).toBe(true)
    expect(darfAbrufen('User-agent: BadBot\nUser-agent: *\nDisallow: /', '/x')).toBe(false)
    expect(darfAbrufen('User-agent: *\nDisallow: /p/\nAllow: /p/offen', '/p/offen/1')).toBe(true)
    expect(darfAbrufen('User-agent: *\nDisallow: /ende$', '/ende/weiter')).toBe(true)
    expect(darfAbrufen('', '/x')).toBe(true)
  })
})

describe('Tagespreise im Katalog', () => {
  const p = katalog[0]!
  const tag = (t: Partial<Tagespreis>) => ({ stand: '2027-01-02', preise: { [p.id]: { cent: 1234, datum: '2027-01-02', lieferbar: false, ...t } } })

  test('der neuere Preis gilt, Händler und Link bleiben', () => {
    const [neu, ...rest] = mitTagespreisen(katalog, tag({}))
    expect(neu).toEqual({ ...p, preis: { ...p.preis!, cent: 1234, datum: '2027-01-02', lieferbar: false } })
    expect(rest).toEqual(katalog.slice(1))
  })

  test('ein später von Hand eingetragener Preis gewinnt', () => {
    expect(mitTagespreisen(katalog, tag({ datum: '2020-01-01' }))).toEqual(katalog)
  })

  test('auffällige Preise lassen sich nachschlagen', () => {
    expect(auffaelligePreise(tag({}))).toEqual(new Map())
    expect(auffaelligePreise(tag({ auffaellig: { cent: 99, datum: '2027-01-02' } }))).toEqual(new Map([[p.id, 99]]))
  })
})

test('die gespeicherten Tagespreise sind gültig und gehören zu Produkten im Katalog', () => {
  const tagespreise = tagespreiseSchema.parse(JSON.parse(readFileSync('daten/preise.json', 'utf8')))
  const ids = new Set(katalog.map((p) => p.id))
  expect(Object.keys(tagespreise.preise).filter((id) => !ids.has(id))).toEqual([])
  expect(Object.values(tagespreise.preise).filter((x) => x.cent <= 0 || x.datum > tagespreise.stand)).toEqual([])
})
