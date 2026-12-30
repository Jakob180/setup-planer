import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { entferne, leeresSetup, setze } from '../src/logik/bauen'
import { betrieb, lagesatz } from '../src/logik/betrieb'
import { bewerte, empfehle, type Welt } from '../src/logik/empfehlung'
import { leeresProdukt, type Antworten, type DatenVon, type Kategorie, type Setup } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const lauf = (s: Setup) => betrieb(s, bewerte(s, welt))
const mit = <K extends Kategorie>(s: Setup, kategorie: K, daten: Partial<DatenVon<K>> = {}) =>
  setze(s, { kategorie, teil: { art: 'eigen', produkt: { ...leeresProdukt(kategorie, `Test ${kategorie}`, daten), id: `eigen-${kategorie}` } }, statt: undefined, status: 'will' }, welt)
const ohne = (s: Setup, kategorie: Kategorie) => entferne(s, s.positionen.find((p) => p.kategorie === kategorie)!.id, welt)

function plane(a: Antworten): Setup {
  const e = empfehle(a, welt)
  if (e.art !== 'ok') throw new Error(e.art)
  return e.setup
}
const gaming = plane(gamingAntworten)
const leer = leeresSetup('plan', 'Plan')

describe('Was läuft', () => {
  test('ein vollständiger, passender PC läuft und der Monitor zeigt ein Bild', () => {
    expect(lauf(gaming)).toMatchObject({ pc: true, laptop: null, monitor: true, fehlt: [], stoert: {} })
  })

  test('ohne Teile gibt es nichts, was laufen könnte', () => {
    expect(lauf(leer)).toEqual({ pc: null, laptop: null, monitor: false, fehlt: [], stoert: {}, bild: null })
  })

  test('nur ein Monitor bekommt kein Signal', () => {
    expect(lauf(mit(leer, 'monitor'))).toMatchObject({ pc: null, laptop: null, monitor: false, bild: null })
  })

  test('fehlt ein unverzichtbares Teil, bleibt der PC aus und der Monitor dunkel', () => {
    expect(lauf(ohne(gaming, 'netzteil'))).toMatchObject({ pc: false, monitor: false, fehlt: ['netzteil'], bild: null })
  })

  test('passt der Prozessor nicht aufs Mainboard, bleibt der PC aus und beide Teile stören', () => {
    const falsch = mit(ohne(gaming, 'cpu'), 'cpu', { sockel: 'gibtsnicht' as never })
    const b = lauf(falsch)
    expect(b).toMatchObject({ pc: false, monitor: false })
    expect(b.stoert).toMatchObject({ cpu: 'fehler', mainboard: 'fehler' })
  })

  test('ein Laptop läuft für sich und versorgt den Monitor', () => {
    expect(lauf(mit(leer, 'laptop'))).toMatchObject({ pc: null, laptop: true, monitor: true })
  })

  test('ein halber PC neben einem Laptop bleibt aus, der Laptop läuft', () => {
    expect(lauf(mit(mit(leer, 'laptop'), 'cpu'))).toMatchObject({ pc: false, laptop: true, monitor: false })
  })

  test('eine zu kleine Tasche und ein zu schmaler Tisch schalten nichts aus, stören aber', () => {
    const tasche = lauf(mit(mit(leer, 'laptop', { zoll: 17.3 }), 'tasche', { maxZoll: 13 }))
    expect(tasche).toMatchObject({ laptop: true })
    expect(tasche.stoert.tasche).toBeDefined()
    const tisch = lauf(mit(gaming, 'tisch', { breiteCm: 30, tiefeCm: 20 }))
    expect(tisch).toMatchObject({ pc: true, monitor: true })
    expect(tisch.stoert.tisch).toBeDefined()
  })

  test('ein Fehler wiegt schwerer als eine Warnung am selben Teil', () => {
    const b = betrieb(gaming, { ...bewerte(gaming, welt), pruefungen: [
      { regel: 'netzteil', ergebnis: 'fehler', erklaerung: '', betrifft: ['netzteil'] },
      { regel: 'netzteil-platz', ergebnis: 'warnung', erklaerung: '', betrifft: ['netzteil', 'gehaeuse'] },
    ] })
    expect(b.stoert).toEqual({ netzteil: 'fehler', gehaeuse: 'warnung' })
  })

  test('was wir nicht prüfen können, schaltet nichts aus und gilt nicht als Störung', () => {
    const b = betrieb(gaming, { ...bewerte(gaming, welt), pruefungen: [{ regel: 'netzteil', ergebnis: 'nicht-pruefbar', erklaerung: '', betrifft: ['netzteil'] }] })
    expect(b).toMatchObject({ pc: true, stoert: {} })
  })

  test('ein Teil, das gar nicht da ist, kann nicht stören', () => {
    const ohneKarte = betrieb(ohne(gaming, 'grafikkarte'), { ...bewerte(gaming, welt), pruefungen: [{ regel: 'bildausgabe', ergebnis: 'fehler', erklaerung: '', betrifft: ['grafikkarte', 'cpu'] }] })
    expect(ohneKarte.stoert).toEqual({ cpu: 'fehler' })
  })

  test('kommt nur das Bild nicht an, läuft der PC trotzdem', () => {
    for (const regel of ['bildausgabe', 'monitoranschluss'] as const) {
      const b = betrieb(gaming, { ...bewerte(gaming, welt), pruefungen: [{ regel, ergebnis: 'fehler', erklaerung: '', betrifft: ['monitor'] }] })
      expect(b).toMatchObject({ pc: true, monitor: false, bild: null })
    }
  })
})

describe('Was am Bildschirm steht', () => {
  test('beim Spielen das erste Spiel mit Schätzung, als Bereich', () => {
    const { bild } = lauf(gaming)
    expect(bild).toMatchObject({ art: 'spiel', spiel: 'cs2' })
    if (bild?.art !== 'spiel') throw new Error('kein Spiel')
    expect(bild.von).toBeLessThan(bild.bis)
  })

  test('ohne Schätzung oder ohne Spiel das Muster zum ersten Zweck', () => {
    expect(lauf(plane(officeAntworten)).bild).toEqual({ art: 'muster', zweck: 'office' })
    const ohneSchaetzung = { ...bewerte(gaming, welt), fps: [{ spiel: 'cs2' as const, schaetzung: { art: 'keine' as const, grund: 'grafikkarte' as const }, ziel: null }] }
    expect(betrieb(gaming, ohneSchaetzung).bild).toEqual({ art: 'muster', zweck: 'gaming' })
  })

  test('am Laptop nie eine FPS-Zahl, ohne Assistent ein neutrales Bild', () => {
    expect(lauf(mit(leer, 'laptop')).bild).toEqual({ art: 'muster', zweck: null })
  })
})

describe('Ein Satz dazu', () => {
  const satz = (s: Setup, aendern: Partial<ReturnType<typeof bewerte>> = {}) => {
    const b = { ...bewerte(s, welt), ...aendern }
    return lagesatz(s, betrieb(s, b), b.pruefungen)
  }
  const eine = (regel: 'netzteil' | 'monitoranschluss', ergebnis: 'fehler' | 'warnung' | 'nicht-pruefbar') => ({ pruefungen: [{ regel, ergebnis, erklaerung: '', betrifft: ['netzteil' as const] }] })

  test.each([
    ['nichts da', leer, {}, null],
    ['nur ein Monitor', mit(leer, 'monitor'), {}, 'Für ein Bild fehlt noch ein PC oder ein Laptop.'],
    ['alles in Ordnung', gaming, {}, 'Alles passt zusammen.'],
    ['ein Teil fehlt', ohne(gaming, 'netzteil'), {}, 'Noch nicht vollständig. Es fehlt: Netzteil.'],
    ['zwei Teile fehlen', ohne(ohne(gaming, 'netzteil'), 'gehaeuse'), {}, 'Noch nicht vollständig. Es fehlen: Netzteil und Gehäuse.'],
    ['fast alles fehlt', mit(leer, 'cpu'), {}, 'Noch nicht vollständig. Es fehlen noch 5 Teile.'],
    ['ein Fehler', gaming, eine('netzteil', 'fehler'), 'So würde der PC nicht starten.'],
    ['kein Bild', gaming, eine('monitoranschluss', 'fehler'), 'Der PC startet, aber am Monitor kommt kein Bild an.'],
    ['eine Warnung', gaming, eine('netzteil', 'warnung'), 'Der PC startet, aber schau dir das an:'],
    ['etwas nicht prüfbar', gaming, eine('netzteil', 'nicht-pruefbar'), 'Soweit wir es prüfen können, passt alles zusammen.'],
    ['ein NAS ohne Platten', mit(leer, 'nas'), {}, 'Noch nicht vollständig. Es fehlt: Festplatte.'],
    ['ein Laptop allein', mit(leer, 'laptop'), { pruefungen: [] }, null],
  ] as const)('%s', (_name, s, aendern, erwartet) => {
    expect(satz(s, aendern as object)).toBe(erwartet)
  })
})
