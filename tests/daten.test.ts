import { readdirSync, readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { katalog } from '../src/katalog'
import { KATEGORIEN, SPEICHER_TB, leeresProdukt, produktSchema, type Produkt } from '../src/logik/modell'

const ordner = new URL('../daten/produkte/', import.meta.url)
const dateien = readdirSync(ordner).filter((d) => d.endsWith('.json'))
const roh = dateien.flatMap((datei) =>
  (JSON.parse(readFileSync(new URL(datei, ordner), 'utf8')) as unknown[]).map((produkt) => ({ datei, produkt })),
)

test('zu jeder Kategorie gibt es genau eine Datei', () => {
  expect(dateien.map((d) => d.replace('.json', '')).toSorted()).toEqual(KATEGORIEN.toSorted())
})

test.each(roh)('$produkt.id entspricht dem Schema und liegt in der richtigen Datei', ({ datei, produkt }) => {
  const ergebnis = produktSchema.safeParse(produkt)
  expect(ergebnis.error?.issues ?? []).toEqual([])
  expect(`${ergebnis.data?.kategorie}.json`).toBe(datei)
})

test.each(roh)('$produkt.id nennt jedes Feld ausdrücklich, auch wenn es unbekannt ist', ({ produkt }) => {
  // Das Schema füllt Fehlendes mit null auf, damit alte Stände lesbar bleiben. Im Katalog wäre das ein übersehenes Feld.
  const { kategorie, daten } = produkt as Produkt
  expect(Object.keys(daten).toSorted()).toEqual(Object.keys(leeresProdukt(kategorie, 'x').daten).toSorted())
})

test('mindestens 100 Produkte, aus jeder Kategorie eines, und der Katalog lädt sie alle', () => {
  expect(roh.length).toBeGreaterThanOrEqual(100)
  expect(katalog.map((p) => p.id).toSorted()).toEqual(roh.map((r) => (r.produkt as Produkt).id).toSorted())
})

/** Kategorien mit nur einem Produkt haben keine Preisklassen, ein Windows ist ein Windows. */
test('jede Kategorie deckt mehrere Preisklassen ab', () => {
  for (const kategorie of KATEGORIEN.filter((k) => k !== 'betriebssystem')) {
    const preise = katalog.filter((p) => p.kategorie === kategorie).map((p) => p.preis!.cent)
    expect(preise.length, kategorie).toBeGreaterThanOrEqual(3)
    expect(Math.max(...preise) / Math.min(...preise), kategorie).toBeGreaterThan(1.5)
  }
})

test('zu jeder Speichergröße, die der Assistent anbietet, gibt es genau passende Festplatten', () => {
  const groessen = katalog.flatMap((p) => (p.kategorie === 'festplatte' && p.daten.dauerbetrieb && p.preis?.lieferbar ? [p.daten.gb] : []))
  for (const tb of SPEICHER_TB) expect(groessen).toContain(tb * 1000)
})

test('keine ID kommt doppelt vor', () => {
  const ids = katalog.map((p) => p.id)
  expect(new Set(ids).size).toBe(ids.length)
})

test.each(katalog)('$id: jede Angabe nennt ihre Quelle', (p) => {
  const belegt = new Set(p.quellen.flatMap((q) => q.felder))
  const angaben = Object.entries({ preis: p.preis, farbe: p.farbe, rgb: p.rgb, ...p.daten })
  const ohneQuelle = angaben.filter(([feld, wert]) => wert !== null && !belegt.has(feld)).map(([feld]) => feld)
  expect(ohneQuelle).toEqual([])
})

test.each(katalog)('$id: der Preis nennt Händler und Link', (p) => {
  expect(p.preis?.haendler).toBeTruthy()
  expect(p.preis?.url).toMatch(/^https:/)
})

test('kein Preis stammt von einer Preisvergleichsseite', () => {
  const vergleicher = /geizhals|idealo|billiger|guenstiger|check24|pcpartpicker/
  expect(katalog.filter((p) => vergleicher.test(p.preis?.url ?? ''))).toEqual([])
})
