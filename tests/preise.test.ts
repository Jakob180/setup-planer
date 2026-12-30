import { expect, test } from 'vitest'
import { katalog } from '../src/katalog'
import { preisAlterTage, preisVeraltet } from '../src/logik/preise'

const erstes = katalog[0]!

test('Preise gelten ab dem 31. Tag als veraltet', () => {
  const preis = { ...erstes.preis!, datum: '2026-12-29' }
  expect(preisAlterTage(preis, '2027-01-28')).toBe(30)
  expect(preisVeraltet(preis, '2027-01-28')).toBe(false)
  expect(preisVeraltet(preis, '2027-01-29')).toBe(true)
})
