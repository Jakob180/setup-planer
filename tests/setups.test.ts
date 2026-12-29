import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { entferne, leeresSetup, setze, setzePrivat, setzeStatus, uebernimm } from '../src/logik/bauen'
import type { Welt } from '../src/logik/empfehlung'
import type { Kategorie, Setup } from '../src/logik/modell'
import {
  aendereSetup, benenne, ersetzeDurch, kopiere, leereSammlung, legeAn, liesSicherung, loesche, machSicherung, nimmDazu, offenes, oeffne, type Sammlung,
} from '../src/logik/setups'

const welt: Welt = { katalog, fps: fpsTabellen }
const alle = (k: Kategorie) => katalog.filter((p) => p.kategorie === k && p.preis)
const mit = (setup: Setup, k: Kategorie, n = 0, status: 'will' | 'habe' = 'will') => setze(setup, { kategorie: k, teil: { art: 'katalog', produktId: alle(k)[n]!.id }, status }, welt)
const namen = (s: Sammlung) => s.plaene.map((p) => p.name)
const ids = (s: Sammlung) => s.plaene.map((p) => p.id)
const start = leereSammlung()
const einer = aendereSetup(start, 'plan', mit(offenes(start), 'maus'), welt)

describe('Mehrere Setups', () => {
  test('am Anfang gibt es einen leeren Plan, der offen ist', () => {
    expect(offenes(start)).toEqual(leeresSetup('plan', 'Mein Plan'))
    expect(start.bestand).toEqual(leeresSetup('bestand', 'Jetziges Setup'))
  })

  test('ein neues bekommt eigene Kennung und eigenen Namen und ist offen', () => {
    const s = legeAn(einer)
    expect([ids(s), namen(s), s.aktiv]).toEqual([['plan', 'plan-2'], ['Mein Plan', 'Mein Plan 2'], 'plan-2'])
    expect(offenes(s).positionen).toEqual([])
    expect(s.plaene[0]).toBe(einer.plaene[0])
  })

  test('ein unberührter leerer Plan sammelt sich nicht an', () => {
    expect(namen(legeAn(legeAn(start)))).toEqual(['Mein Plan'])
    expect(namen(legeAn(benenne(start, 'plan', 'Büro')))).toEqual(['Büro', 'Mein Plan'])
  })

  test('ein mitgebrachtes Setup behält seinen Namen, solange er frei ist', () => {
    const fremd = { ...mit(leeresSetup('plan', 'Büro'), 'maus'), id: 'plan' }
    const s = legeAn(legeAn(einer, fremd), fremd)
    expect(namen(s)).toEqual(['Mein Plan', 'Büro', 'Büro 2'])
    expect(new Set(ids(s)).size).toBe(3)
  })

  test('eine Kopie enthält auch Kaufdaten und ändert das Original nicht mehr', () => {
    const gekauft = aendereSetup(einer, 'plan', setzePrivat(setzeStatus(offenes(einer), 'maus', 'gekauft', welt), 'maus', { bezahltCent: 1500 }), welt)
    const s = kopiere(gekauft, 'plan')
    expect(namen(s)).toEqual(['Mein Plan', 'Mein Plan Kopie'])
    expect(offenes(s).positionen).toEqual(offenes(gekauft).positionen)
    const danach = aendereSetup(s, 'plan-2', entferne(offenes(s), 'maus', welt), welt)
    expect(danach.plaene[0]).toBe(gekauft.plaene[0])
    expect(offenes(danach).positionen).toEqual([])
  })

  test('ein neu geplantes Setup bleibt auf seinem Platz, auch wenn es eine andere Kennung mitbringt', () => {
    const s = legeAn(einer)
    const danach = aendereSetup(s, 'plan-2', mit(leeresSetup('plan', 'Mein Plan 2'), 'cpu'), welt)
    expect(ids(danach)).toEqual(['plan', 'plan-2'])
    expect(danach.plaene[0]).toBe(s.plaene[0])
  })

  test('umbenennen: Leerzeichen weg, leer bleibt beim alten, sehr lang wird gekürzt', () => {
    expect(namen(benenne(einer, 'plan', '  Zocken  '))).toEqual(['Zocken'])
    expect(benenne(einer, 'plan', '   ')).toBe(einer)
    expect(offenes(benenne(einer, 'plan', 'x'.repeat(200))).name).toHaveLength(60)
  })

  test('öffnen wechselt nur, Unbekanntes ändert nichts', () => {
    const s = legeAn(einer)
    expect(oeffne(s, 'plan')).toEqual({ ...s, aktiv: 'plan' })
    expect(oeffne(s, 'gibtsnicht')).toBe(s)
  })

  test('löschen: danach ist ein anderes offen, nach dem letzten ein leeres', () => {
    const s = legeAn(einer)
    expect(loesche(s, 'plan-2')).toEqual({ ...einer, aktiv: 'plan' })
    expect(loesche(s, 'plan')).toMatchObject({ aktiv: 'plan-2' })
    expect(loesche(einer, 'plan')).toEqual(start)
  })

  test('eine Änderung am jetzigen Setup wirkt in allen Plänen, die Teile davon verwenden', () => {
    const bestand = mit(start.bestand, 'maus', 0, 'habe')
    let s = aendereSetup(einer, 'bestand', bestand, welt)
    s = aendereSetup(s, 'plan', uebernimm(offenes(s), bestand.positionen[0]!, welt), welt)
    s = kopiere(s, 'plan')
    const ohne = aendereSetup(s, 'bestand', entferne(bestand, 'maus', welt), welt)
    expect(ohne.plaene.map((p) => p.positionen)).toEqual([[], []])
  })
})

describe('Sicherung', () => {
  const bestand = mit(start.bestand, 'cpu', 0, 'habe')
  const voll = (() => {
    const s = aendereSetup(einer, 'bestand', bestand, welt)
    const plan = setzePrivat(uebernimm(offenes(s), bestand.positionen[0]!, welt), 'maus', { notiz: 'geheim' })
    return legeAn(aendereSetup(s, 'plan', plan, welt))
  })()
  const text = machSicherung(voll, '2026-12-29')

  test('enthält alles, auch Privates, und kommt unverändert zurück', () => {
    expect(text).toContain('geheim')
    const gelesen = liesSicherung(text)!
    expect(gelesen.erstellt).toBe('2026-12-29')
    expect(ersetzeDurch(gelesen)).toEqual(voll)
  })

  test.each([
    ['kein JSON', 'hallo'],
    ['etwas anderes', '{"a":1}'],
    ['kein Setup drin', JSON.stringify({ ...JSON.parse(text), plaene: [] })],
    ['kaputtes Setup', JSON.stringify({ ...JSON.parse(text), plaene: [{ id: 'x' }] })],
    ['neueres Format', JSON.stringify({ ...JSON.parse(text), version: 2 })],
  ])('%s wird abgelehnt', (_name, inhalt) => expect(liesSicherung(inhalt)).toBeNull())

  test('ist der offene Plan nicht dabei oder eine Kennung doppelt, bleibt alles benutzbar', () => {
    const roh = JSON.parse(text)
    const s = ersetzeDurch(liesSicherung(JSON.stringify({ ...roh, aktiv: 'weg', plaene: [roh.plaene[0], roh.plaene[0]] }))!)
    expect(new Set(ids(s)).size).toBe(2)
    expect(ids(s)).toContain(s.aktiv)
  })

  test('dazunehmen lässt das Eigene, wie es ist', () => {
    const eigenes = aendereSetup(einer, 'bestand', mit(start.bestand, 'cpu', 1, 'habe'), welt)
    const s = nimmDazu(eigenes, liesSicherung(text)!, welt)
    expect(s.plaene[0]).toBe(eigenes.plaene[0])
    expect(s.bestand).toBe(eigenes.bestand)
    expect(namen(s)).toEqual(['Mein Plan', 'Mein Plan 2'])
  })

  test('Teile aus dem fremden jetzigen Setup zeigen danach nicht auf die eigenen', () => {
    const eigenes = aendereSetup(einer, 'bestand', mit(start.bestand, 'cpu', 1, 'habe'), welt)
    const s = nimmDazu(eigenes, liesSicherung(text)!, welt)
    const cpu = (x: Sammlung) => x.plaene[1]!.positionen.find((p) => p.kategorie === 'cpu')
    expect(cpu(s)).toMatchObject({ id: 'cpu', status: 'habe', teil: { produktId: alle('cpu')[0]!.id } })
    expect(cpu(aendereSetup(s, 'bestand', leeresSetup('bestand', 'Jetziges Setup'), welt))).toEqual(cpu(s))
  })

  test('ist das eigene jetzige Setup leer, kommt es mit und bleibt verbunden', () => {
    const s = nimmDazu(start, liesSicherung(text)!, welt)
    expect(s.bestand.positionen).toEqual(bestand.positionen)
    expect(s.plaene[0]!.positionen.map((p) => p.id)).toContain('habe-cpu')
    expect(namen(s)[0]).toBe('Mein Plan')
  })
})
