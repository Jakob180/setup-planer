import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { entwurfSchema, leererEntwurf } from '../src/logik/assistent'
import { leeresSetup } from '../src/logik/bauen'
import { empfehle } from '../src/logik/empfehlung'
import { setupSchema } from '../src/logik/modell'
import { leereSammlung, legeAn, offenes, oeffne } from '../src/logik/setups'
import { lade, ladeSammlung, sichere, sichereSammlung, type Ablage } from '../src/speicher'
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

describe('Mehrere Setups im Speicher', () => {
  const bestand = { ...leeresSetup('bestand', 'Jetziges Setup'), positionen: setup.positionen.slice(0, 1).map((p) => ({ ...p, status: 'habe' as const })) }
  const zwei = { ...oeffne(legeAn({ ...leereSammlung(), plaene: [setup] }, { ...setup, name: 'Büro' }), 'plan'), bestand }
  const geoeffnet = (a: Ablage) => ladeSammlung(a)
  const eintrag = (a: { inhalt: Record<string, string> }, teil: string) => Object.keys(a.inhalt).find((k) => k.endsWith(`:${teil}`))!

  test('kommen unverändert zurück, samt offenem Plan und jetzigem Setup', () => {
    const a = ablage()
    expect(sichereSammlung(zwei, a)).toBe(true)
    expect(geoeffnet(a)).toEqual(zwei)
    sichereSammlung(oeffne(zwei, 'plan-2'), a)
    expect(offenes(geoeffnet(a)).name).toBe('Büro')
  })

  test('nichts gespeichert ergibt einen leeren Plan', () => expect(geoeffnet(ablage())).toEqual(leereSammlung()))

  test('der eine Plan von früher wird zum ersten Setup, der alte Eintrag verschwindet', () => {
    const a = ablage()
    sichere('setup', setup, a)
    sichere('bestand', bestand, a)
    expect(geoeffnet(a)).toEqual({ plaene: [setup], aktiv: setup.id, bestand })
    expect(eintrag(a, 'setup')).toBeUndefined()
    expect(geoeffnet(a)).toEqual({ plaene: [setup], aktiv: setup.id, bestand })
  })

  test('lässt sich beim Übernehmen nichts speichern, bleibt der alte Eintrag liegen', () => {
    const a = ablage()
    sichere('setup', setup, a)
    const voll: Ablage = { ...a, setItem: () => { throw new Error('voll') } }
    expect(offenes(geoeffnet(voll))).toEqual(setup)
    expect(eintrag(a, 'setup')).toBeDefined()
  })

  test('ein kaputter Plan reißt die anderen nicht mit', () => {
    const a = ablage()
    sichereSammlung(zwei, a)
    const k = eintrag(a, 'setups')
    a.inhalt[k] = JSON.stringify([{ kaputt: true }, ...JSON.parse(a.inhalt[k]!).slice(1)])
    const s = geoeffnet(a)
    expect(s.plaene.map((p) => p.name)).toEqual(['Büro'])
    expect(s.aktiv).toBe(s.plaene[0]!.id)
    expect(s.bestand).toEqual(bestand)
  })

  test('ist der Speicher gesperrt, geht es leer weiter, und die Seite erfährt es', () => {
    const wirft = () => { throw new Error('gesperrt') }
    const gesperrt: Ablage = { getItem: wirft, setItem: wirft, removeItem: wirft }
    expect(geoeffnet(gesperrt)).toEqual(leereSammlung())
    expect(sichereSammlung(zwei, gesperrt)).toBe(false)
  })
})

test('Antworten von früher, in denen neuere Angaben fehlen, gehen nicht verloren', () => {
  const { neu: _, ...frueher } = { ...leererEntwurf, budget: '900' }
  expect(entwurfSchema.parse(frueher)).toEqual({ ...leererEntwurf, budget: '900', neu: false })
})
