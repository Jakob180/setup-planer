import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { empfehle } from '../src/logik/empfehlung'
import { setupSchema } from '../src/logik/modell'
import { lade, sichere, type Ablage } from '../src/speicher'
import { gamingAntworten } from './hilfen'

function ablage(start: Record<string, string> = {}): Ablage & { inhalt: Record<string, string> } {
  const inhalt = { ...start }
  return { inhalt, getItem: (k) => inhalt[k] ?? null, setItem: (k, v) => void (inhalt[k] = v), removeItem: (k) => void delete inhalt[k] }
}
const e = empfehle(gamingAntworten, { katalog, fps: fpsTabellen })
const setup = e.art === 'ok' ? e.setup : (undefined as never)

describe('Speicher', () => {
  test('ein gesichertes Setup kommt unverändert zurück', () => {
    const a = ablage()
    sichere('setup', setup, a)
    expect(lade('setup', setupSchema, a)).toEqual(setup)
  })

  test.each([
    ['kaputtes JSON', '{"version":1,'],
    ['fremder Inhalt', '"hallo"'],
    ['unbekannte Version', JSON.stringify({ ...setup, version: 99 })],
    ['nichts gespeichert', undefined],
  ])('%s ergibt null statt eines Absturzes', (_name, inhalt) => {
    const a = ablage()
    sichere('setup', setup, a)
    const schluessel = Object.keys(a.inhalt)[0]!
    if (inhalt === undefined) delete a.inhalt[schluessel]
    else a.inhalt[schluessel] = inhalt
    expect(lade('setup', setupSchema, a)).toBeNull()
  })

  test('ist der Speicher gesperrt oder voll, läuft die Seite weiter', () => {
    const wirft = () => { throw new Error('gesperrt') }
    const gesperrt: Ablage = { getItem: wirft, setItem: wirft, removeItem: wirft }
    expect(lade('setup', setupSchema, gesperrt)).toBeNull()
    expect(sichere('setup', setup, gesperrt)).toBe(false)
  })

  test('null löscht den Eintrag', () => {
    const a = ablage()
    sichere('setup', setup, a)
    sichere('setup', null, a)
    expect(a.inhalt).toEqual({})
  })
})
