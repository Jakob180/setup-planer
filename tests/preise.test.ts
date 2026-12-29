import { expect, test } from 'vitest'
import { katalog } from '../src/katalog'
import { jsonPreisquelle, mitPreisen, preisAlterTage, preisVeraltet } from '../src/logik/preise'

const erstes = katalog[0]!

test('die JSON-Quelle liefert nur angefragte Produkte mit belegtem Preis', async () => {
  const quelle = jsonPreisquelle([erstes, { ...katalog[1]!, preis: null }, katalog[2]!])
  const preise = await quelle.hole([erstes.id, katalog[1]!.id, 'gibt-es-nicht'])
  expect([...preise.keys()]).toEqual([erstes.id])
})

test('eine andere Preisquelle ersetzt Preise, ohne den Rest zu verändern', async () => {
  const neu = { ...erstes.preis!, cent: 1, haendler: 'Künftige API' }
  const ergebnis = await mitPreisen(katalog, { hole: async () => new Map([[erstes.id, neu]]) })
  expect(ergebnis[0]).toEqual({ ...erstes, preis: neu })
  expect(ergebnis.slice(1)).toEqual(katalog.slice(1))
})

test('fällt eine Preisquelle aus, bleiben die gespeicherten Preise', async () => {
  const kaputt = { hole: () => Promise.reject(new Error('offline')) }
  expect(await mitPreisen(katalog, kaputt)).toEqual(katalog)
})

test('Preise gelten ab dem 31. Tag als veraltet', () => {
  const preis = { ...erstes.preis!, datum: '2026-12-29' }
  expect(preisAlterTage(preis, '2027-01-28')).toBe(30)
  expect(preisVeraltet(preis, '2027-01-28')).toBe(false)
  expect(preisVeraltet(preis, '2027-01-29')).toBe(true)
})
