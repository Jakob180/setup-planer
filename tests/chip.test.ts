import { describe, expect, test } from 'vitest'
import { eigenesProdukt, leereEingabe, mitChip } from '../src/logik/eigen'
import { prozessorSchluessel } from '../src/logik/modell/chip'
import { leeresProdukt, type Position, type Setup } from '../src/logik/modell'
import { leeresSetup } from '../src/logik/bauen'
import { alsText, ausText } from '../src/logik/teilen'
import { ladeSammlung, type Ablage } from '../src/speicher'

describe('Prozessor am Namen erkennen', () => {
  test.each([
    ['AMD Ryzen 5 5600X', 'ryzen-5600x'], ['ryzen 5 5600x', 'ryzen-5600x'], ['Ryzen 5600X', 'ryzen-5600x'], ['AMD Ryzen 5 5600 X', 'ryzen-5600x'],
    ['AMD Ryzen 5 5600 OEM/Tray', 'ryzen-5600'], ['Ryzen 5 5600 (Boxed)', 'ryzen-5600'], ['AMD Ryzen 5 5600G', 'ryzen-5600g'],
    ['AMD Ryzen 7 5800X3D 3.4 GHz 8-Core AM4', 'ryzen-5800x3d'], ['AMD Ryzen 7 5800X3D 10th Anniversary Edition', 'ryzen-5800x3d'],
    ['Intel Core i9-14900KF', 'core-14900k'], ['Intel Core i5 12400F', 'core-12400'], ['i7-10700K', 'core-10700k'], ['Intel Core i7 8700K Tray', 'core-8700k'],
    ['Intel Core Ultra 7 265KF', 'ultra-265k'], ['Intel Core Ultra 5 225F', 'ultra-225'], ['Intel Core Ultra 5 250KF Plus', 'ultra-250k-plus'], ['Intel Core Ultra 9 285', 'ultra-285'],
  ])('%s', (name, erwartet) => expect(prozessorSchluessel(name)).toBe(erwartet))

  // Ein falscher Chip ergäbe falsche FPS. Im Zweifel also lieber keiner.
  test.each([
    'AMD Ryzen 9 9950X3D2', 'AMD Ryzen 5 5600H', 'AMD Ryzen 7 7840HS', 'Intel Core i7-12700H', 'Intel Core Ultra 9 285H', 'AMD Ryzen Threadripper 3970X',
    'AMD Ryzen 5 PRO 5650G', 'Mein alter PC', '',
  ])('erkennt nichts bei „%s“', (name) => expect(prozessorSchluessel(name)).toBeNull())

  test('was es anders getaktet gibt, bleibt ein eigenes Modell', () => {
    expect(prozessorSchluessel('Intel Core i5 8600T Tray')).not.toBe(prozessorSchluessel('Intel Core i5 8600'))
    expect(prozessorSchluessel('Intel Core i9 13900KS')).not.toBe(prozessorSchluessel('Intel Core i9 13900K'))
  })
})

describe('Chip nachtragen', () => {
  const cpu = (modell: string, chip: string | null = null) => leeresProdukt('cpu', modell, { chip })

  test('nur bei Prozessoren mit Messwerten und nur, wenn er fehlt', () => {
    expect(mitChip(cpu('Ryzen 5 5600X')).daten).toMatchObject({ chip: 'ryzen-5-5600x' })
    expect(mitChip(cpu('Core i5-6500')).daten).toMatchObject({ chip: null })
    expect(mitChip(cpu('Ryzen 5 5600X', 'ryzen-7-9800x3d')).daten).toMatchObject({ chip: 'ryzen-7-9800x3d' })
    const maus = leeresProdukt('maus', 'Ryzen 5 5600X')
    expect(mitChip(maus)).toBe(maus)
  })

  test('wer den Namen selbst eintippt, muss das Modell nicht noch auswählen', () => {
    const p = eigenesProdukt({ ...leereEingabe('cpu'), name: 'AMD Ryzen 5 5600X' }, [], '2026-12-30')
    expect(p).toMatchObject({ produkt: { daten: { chip: 'ryzen-5-5600x' } } })
  })

  const position: Position = { id: 'cpu', kategorie: 'cpu', menge: 1, teil: { art: 'eigen', produkt: cpu('Ryzen 5 5600X') }, status: 'habe', fixiert: true, begruendung: null }
  const alt: Setup = { ...leeresSetup('bestand', 'Jetziges Setup'), positionen: [position] }
  const chipVon = (s: Setup) => s.positionen.map((p) => p.teil.art === 'eigen' && p.teil.produkt.daten)

  test('schon gespeicherte Setups bekommen ihn beim Laden', () => {
    const inhalt = new Map([['setup-planer:v1:setups', JSON.stringify([{ ...alt, id: 'plan', name: 'Alt' }])], ['setup-planer:v1:bestand', JSON.stringify(alt)]])
    const ablage: Ablage = { getItem: (k) => inhalt.get(k) ?? null, setItem: (k, v) => void inhalt.set(k, v), removeItem: (k) => void inhalt.delete(k) }
    const { bestand, plaene } = ladeSammlung(ablage)
    expect(chipVon(bestand)).toMatchObject([{ chip: 'ryzen-5-5600x' }])
    expect(chipVon(plaene[0]!)).toMatchObject([{ chip: 'ryzen-5-5600x' }])
  })

  test('auch ein alter Link', () => {
    expect(chipVon(ausText(alsText(alt))!)).toMatchObject([{ chip: 'ryzen-5-5600x' }])
  })
})
