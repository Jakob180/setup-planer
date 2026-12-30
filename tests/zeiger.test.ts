import { beforeEach, describe, expect, test, vi } from 'vitest'
import { leeresSetup } from '../src/logik/bauen'
import { gezeigt, giltFuer, vorschau } from '../src/ui/zeiger'

beforeEach(() => {
  gezeigt.setze(null)
  vorschau.setze(null)
})

describe('Merker', () => {
  test('sagt Bescheid, wenn sich etwas ändert, und schweigt sonst', () => {
    const hoerer = vi.fn()
    const ab = gezeigt.hoere(hoerer)
    gezeigt.setze('cpu')
    gezeigt.setze('cpu')
    expect(hoerer).toHaveBeenCalledTimes(1)
    expect(gezeigt.hole()).toBe('cpu')
    ab()
    gezeigt.setze(null)
    expect(hoerer).toHaveBeenCalledTimes(1)
  })
})

describe('Vorschau', () => {
  const alt = leeresSetup('plan', 'Alt')
  const neu = { ...alt, budgetCent: 100 }

  test('gilt nur für genau den Stand, zu dem sie gerechnet wurde', () => {
    const v = { zu: alt, setup: neu }
    expect(giltFuer(v, alt)).toBe(neu)
    expect(giltFuer(v, { ...alt })).toBeNull()
    expect(giltFuer(v, neu)).toBeNull()
    expect(giltFuer(null, alt)).toBeNull()
  })
})
