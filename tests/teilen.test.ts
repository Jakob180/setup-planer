import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { fixiere, leeresSetup, setze, setzeMenge, setzePrivat, setzeStatus } from '../src/logik/bauen'
import { OPENDB, ausDatenbank } from '../src/logik/datenbank'
import { bewerte, empfehle, produktVon, type Welt } from '../src/logik/empfehlung'
import { eigenesProdukt } from '../src/logik/eigen'
import { leeresProdukt, setupSchema, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'
import { alsEigenes, alsText, ausText } from '../src/logik/teilen'
import { entpacke, packe } from '../src/teilen'
import { gamingAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const empfohlen = (() => {
  const e = empfehle(gamingAntworten, welt)
  if (e.art !== 'ok') throw new Error(e.art)
  return e.setup
})()
const aus = (k: Kategorie) => katalog.find((p) => p.kategorie === k && p.preis)!
const datenbankteil: Produkt = {
  ...leeresProdukt('maus', 'G502 HERO', { verbindung: 'kabel', dpi: 25600 }), id: 'opendb-1234abcd', hersteller: 'Logitech', farbe: 'schwarz', rgb: true,
  quellen: [{ url: OPENDB.url, abgerufen: OPENDB.abgerufen, felder: ['farbe', 'rgb', 'verbindung', 'dpi'] }],
  preis: { cent: 4490, datum: '2026-12-29', haendler: null, url: null, lieferbar: null },
}
const mitLink = eigenesProdukt({ kategorie: 'headset', name: 'Mein Headset', preis: '59,90', link: 'https://www.shop.at/h', eckdaten: {} }, katalog, '2026-12-29')
if ('fehler' in mitLink) throw new Error('Testdaten')
const eigen = (s: Setup, produkt: Produkt) => setze(s, { kategorie: produkt.kategorie, teil: { art: 'eigen', produkt } }, welt)

/** Ein Setup, in dem alles Private steht, was es geben kann */
const privat = (() => {
  let s: Setup = { ...eigen(eigen({ ...empfohlen, name: 'Zocken' }, datenbankteil), mitLink.produkt), budgetCent: 123_456 }
  s = setzeStatus(setzeMenge(s, 'ssd', 2, welt), 'ssd', 'bestellt', welt)
  s = setzeStatus(s, 'netzteil', 'gekauft', welt)
  s = setzeStatus(s, 'monitor', 'habe', welt)
  for (const p of s.positionen) s = setzePrivat(s, p.id, { bezahltCent: 77_701, kaufdatum: '2027-03-04', haendler: 'Geheimladen', garantieEnde: '2029-03-04', notiz: 'streng geheim', wertCent: 77_702 })
  return s
})()

describe('Was im Link steht', () => {
  const text = alsText(privat)

  test('nichts Privates, kein Budget, keine Antworten, kein Kaufstatus', () => {
    for (const wort of ['geheim', 'Geheim', '77701', '77702', '2027-03-04', '2029-03-04', '123456', 'bestellt', 'gekauft', 'vorlieben', 'budget', 'umfang']) expect(text, wort).not.toContain(wort)
  })

  test('Name, Teile, Mengen, Preise, Spiele und was schon da ist', () => {
    const s = ausText(text)!
    expect(s.name).toBe('Zocken')
    expect(s.gaming).toEqual(privat.gaming)
    expect(s.antworten).toBeNull()
    expect(s.budgetCent).toBeNull()
    expect(s.positionen.map((p) => [p.kategorie, p.menge, p.status])).toEqual(privat.positionen.map((p) => [p.kategorie, p.menge, p.status === 'habe' ? 'habe' : 'will']))
    expect(s.positionen.map((p) => produktVon(p, welt)?.modell)).toEqual(privat.positionen.map((p) => produktVon(p, welt)?.modell))
  })

  test('Daten eines Datenbankteils kommen vollständig an, samt Quelle', () => {
    const p = produktVon(ausText(text)!.positionen.find((x) => x.kategorie === 'maus')!, welt)!
    expect(p).toMatchObject({ hersteller: 'Logitech', modell: 'G502 HERO', farbe: 'schwarz', rgb: true, daten: datenbankteil.daten, preis: datenbankteil.preis })
    expect(ausDatenbank(p)).toBe(true)
  })

  test('Prüfungen und FPS sind beim Empfänger dieselben', () => {
    const [hier, dort] = [bewerte(privat, welt), bewerte(ausText(text)!, welt)]
    expect(dort.pruefungen).toEqual(hier.pruefungen)
    expect(dort.fps).toEqual(hier.fps)
  })
})

describe('Ein Link ist eine fremde Eingabe', () => {
  const roh = JSON.parse(alsText(privat))
  const mitTeil = (teil: object) => JSON.stringify({ ...roh, teile: [teil] })

  test.each([
    ['kein JSON', '{'],
    ['falsche Version', JSON.stringify({ ...roh, v: 9 })],
    ['zusätzliche Angaben', JSON.stringify({ ...roh, notiz: 'x' })],
    ['unbekannte Kategorie', mitTeil({ k: 'rakete', p: 'x' })],
    ['gefährlicher Link', mitTeil({ k: 'maus', e: { m: 'Maus', c: 100, t: '2026-12-29', u: 'javascript:alert(1)' } })],
    ['unsinnige Daten', mitTeil({ k: 'maus', e: { m: 'Maus', d: { dpi: 'viel' } } })],
    ['weder Katalog noch eigen', mitTeil({ k: 'maus' })],
    ['ewig langer Name', JSON.stringify({ ...roh, name: 'x'.repeat(1000) })],
    ['tausend Teile', JSON.stringify({ ...roh, teile: Array(1000).fill({ k: 'ssd', p: 'x' }) })],
    ['riesige Menge', mitTeil({ k: 'ssd', p: 'x', n: 1e9 })],
  ])('%s wird abgelehnt', (_name, text) => expect(ausText(text)).toBeNull())

  test('der Händlername kommt immer aus der Adresse, nie aus dem Link', () => {
    const p = produktVon(ausText(mitTeil({ k: 'maus', e: { m: 'Maus', c: 100, t: '2026-12-29', u: 'https://www.boese.example/alternate' } }))!.positionen[0]!, welt)!
    expect(p.preis?.haendler).toBe('boese.example')
  })

  test('mehrere Teile derselben Art bekommen eigene Plätze', () => {
    const s = ausText(JSON.stringify({ ...roh, teile: [{ k: 'ssd', p: 'a' }, { k: 'ssd', p: 'b' }] }))!
    expect(s.positionen.map((p) => p.id)).toEqual(['ssd', 'ssd-2'])
  })
})

test('als eigenes gespeichert ist alles noch zu kaufen und festgelegt', () => {
  const s = alsEigenes(ausText(alsText(privat))!)
  expect(new Set(s.positionen.map((p) => `${p.status} ${p.fixiert} ${p.begruendung}`))).toEqual(new Set(['will true null']))
  expect(setupSchema.parse(s)).toEqual(s)
  expect(fixiere(s, 'ssd', false, welt).positionen).toHaveLength(s.positionen.length)
})

describe('Packen', () => {
  test('hin und zurück, auch mit Umlauten, und nur mit Zeichen, die in jeder Adresse gehen', async () => {
    const text = alsText({ ...privat, name: 'Büro & Übung 🎮' })
    const code = await packe(text)
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/)
    expect(await entpacke(code)).toBe(text)
  })

  test('ein volles Setup aus Datenbankteilen bleibt kurz genug für jeden Messenger', async () => {
    let s = leeresSetup('plan', 'Lang')
    for (const k of ['cpu', 'kuehler', 'mainboard', 'ram', 'grafikkarte', 'ssd', 'netzteil', 'gehaeuse', 'monitor', 'tastatur', 'maus', 'headset'] as const) {
      const p = aus(k)
      s = eigen(s, { ...p, id: `opendb-${k}`, preis: datenbankteil.preis, quellen: datenbankteil.quellen })
    }
    expect((await packe(alsText(s))).length).toBeLessThan(2000)
  })

  test('ohne Packhilfe im Browser geht es auch, nur länger', async () => {
    const vorher = globalThis.CompressionStream
    // @ts-expect-error ältere Browser kennen das nicht
    delete globalThis.CompressionStream
    const code = await packe('Grüße').finally(() => { globalThis.CompressionStream = vorher })
    expect(await entpacke(code)).toBe('Grüße')
  })

  test.each(['', '1', 'quatsch', 'AAAA1', '%%%0', 'abc9'])('verstümmelt: „%s“ ergibt null', async (code) => expect(await entpacke(code)).toBeNull())

  test('ein Code endet nie auf einem Zeichen, das Messenger beim Verlinken weglassen', async () => {
    for (const text of ['a', 'bb', 'Büro', '{"v":1}', 'ÿ~~~???', '>>>???']) expect(await packe(text)).toMatch(/[01]$/)
  })

  test('ein abgeschnittener Link ergibt null', async () => {
    const code = await packe(alsText(privat))
    expect(await entpacke(code.slice(0, -20))).toBeNull()
  })

  test('eine Zip-Bombe wird abgebrochen', async () => {
    expect(await entpacke(await packe('a'.repeat(5_000_000)))).toBeNull()
  })
})
