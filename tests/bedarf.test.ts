import { describe, expect, test } from 'vitest'
import { leiteBedarfAb } from '../src/logik/bedarf'
import { leeresProdukt, type Antworten, type Aufloesung, type Kategorie } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const mitOffice = (o: Partial<NonNullable<Antworten['office']>>) =>
  leiteBedarfAb({ ...officeAntworten, office: { ...officeAntworten.office!, ...o } })
const plaetze = (a: Antworten) => leiteBedarfAb(a).plaetze.map((p) => `${p.menge}x ${p.id}`)

describe('Gaming', () => {
  test('braucht Grafikkarte, sechs Kerne und einen Prozessor mit bekannter Spieleleistung', () => {
    expect(leiteBedarfAb(gamingAntworten)).toMatchObject({ grafikkarteNoetig: true, cpu: { minKerne: 6, spieleleistungBekannt: true } })
  })

  test.each<[Aufloesung, number]>([['fhd', 6], ['wqhd', 8], ['uhd', 12]])('%s braucht mindestens %i GB Grafikspeicher', (aufloesung, gb) => {
    expect(leiteBedarfAb({ ...gamingAntworten, gaming: { ...gamingAntworten.gaming!, aufloesung } }).minVramGb).toBe(gb)
  })

  test('mindestens 16 GB RAM und 500 GB SSD, Ziel ist das Doppelte', () => {
    expect(leiteBedarfAb(gamingAntworten)).toMatchObject({ ramGb: { min: 16, ziel: 32 }, ssdGb: { min: 500, ziel: 1000 } })
  })

  test('der Monitor hat die gewählte Auflösung und im besten Fall so viel Hertz wie die Ziel-FPS', () => {
    expect(leiteBedarfAb(gamingAntworten).plaetze.find((p) => p.id === 'monitor')).toMatchObject({ monitor: { aufloesung: 'fhd', zielHz: 144 } })
  })
})

describe('Office', () => {
  test('kommt ohne Grafikkarte aus, dann muss der Prozessor das Bild ausgeben', () => {
    const b = leiteBedarfAb(officeAntworten)
    expect(b).toMatchObject({ grafikkarteNoetig: false, cpu: { minKerne: 4, spieleleistungBekannt: false } })
    expect(b.plaetze.map((p) => p.id)).not.toContain('grafikkarte')
  })

  test('einfache Programme: 16 GB sind schon das Ziel', () => {
    expect(mitOffice({ programme: ['browser'] }).ramGb).toEqual({ min: 16, ziel: 16 })
  })

  test.each(['grosse-tabellen', 'viele-gleichzeitig'] as const)('%s: Ziel sind 32 GB und sechs Kerne', (p) => {
    expect(mitOffice({ programme: ['browser', p] })).toMatchObject({ ramGb: { ziel: 32 }, cpu: { zielKerne: 6 } })
  })

  test('ab 4 Stunden am Tag zählt ein höhenverstellbarer Monitor, ab 6 Stunden ein schärferes Bild', () => {
    const monitor = (stundenProTag: number) => mitOffice({ stundenProTag }).plaetze.find((p) => p.id === 'monitor')?.monitor
    expect(monitor(3)).toMatchObject({ hoehenverstellbar: false, zielAufloesung: 'fhd' })
    expect(monitor(4)).toMatchObject({ hoehenverstellbar: true, zielAufloesung: 'fhd' })
    expect(monitor(6)).toMatchObject({ hoehenverstellbar: true, zielAufloesung: 'wqhd' })
  })

  test('mehrere Monitore werden zusammen geplant', () => {
    expect(plaetze({ ...officeAntworten, office: { ...officeAntworten.office!, monitore: 2 } })).toContain('2x monitor')
  })
})

describe('Gaming und Office zusammen', () => {
  const beides: Antworten = { ...gamingAntworten, zwecke: ['gaming', 'office'], office: { programme: ['office'], monitore: 2, stundenProTag: 5 } }

  test('der strengere Wert gewinnt', () => {
    expect(leiteBedarfAb(beides)).toMatchObject({ grafikkarteNoetig: true, cpu: { minKerne: 6 }, ramGb: { ziel: 32 } })
  })

  test('ein Monitor zum Spielen, der zweite ist ein günstigerer Nebenmonitor', () => {
    const b = leiteBedarfAb(beides)
    expect(plaetze(beides)).toEqual(expect.arrayContaining(['1x monitor', '1x monitor-neben']))
    expect(b.plaetze.find((p) => p.id === 'monitor-neben')?.monitor?.aufloesung).toBeNull()
  })
})

describe('Umfang und vorhandene Teile', () => {
  test('nur was im Budget enthalten sein soll, wird geplant', () => {
    expect(plaetze({ ...gamingAntworten, umfang: ['maus', 'monitor'] })).toEqual(['1x monitor', '1x maus'])
  })

  test('was schon da ist, wird nicht noch einmal geplant', () => {
    const vorhanden = [leeresProdukt('ssd', 'Meine SSD'), leeresProdukt('monitor', 'Mein Monitor')]
    const ids = leiteBedarfAb({ ...gamingAntworten, vorhanden }).plaetze.map((p) => p.id)
    expect(ids).not.toContain('ssd')
    expect(ids).not.toContain('monitor')
  })

  test('ein vorhandener Monitor zählt mit: Von zwei fehlt nur noch einer', () => {
    const a = { ...officeAntworten, office: { ...officeAntworten.office!, monitore: 2 }, vorhanden: [leeresProdukt('monitor', 'Mein Monitor')] }
    expect(plaetze(a)).toContain('1x monitor')
  })
})

test('WLAN ist eine harte Bedingung, die übrigen Vorlieben sind Wünsche', () => {
  const vorlieben = { ...gamingAntworten.vorlieben, wlan: true, leise: true }
  expect(leiteBedarfAb({ ...gamingAntworten, vorlieben })).toMatchObject({ wlan: true, wuensche: { leise: true } })
})

describe('Gegebene Teile: vorhanden oder selbst gewählt', () => {
  const gegeben = (id: string, menge = 1, daten = {}) => {
    const kategorie = id.replace(/^habe-|-(neben|\d+)$/g, '') as Kategorie
    return { id, menge, produkt: leeresProdukt(kategorie, id, daten) }
  }
  const beides: Antworten = { ...gamingAntworten, umfang: ['monitor'], zwecke: ['gaming', 'office'], office: { ...officeAntworten.office!, monitore: 2 } }
  const monitore = (...g: ReturnType<typeof gegeben>[]) => leiteBedarfAb(beides, g).plaetze.map((p) => [p.id, p.menge, p.monitor?.aufloesung])

  test('sie belegen ihren Platz', () => {
    expect(leiteBedarfAb(gamingAntworten, [gegeben('cpu')]).plaetze.map((p) => p.kategorie)).not.toContain('cpu')
  })

  test('ein selbst gewählter Hauptmonitor lässt den zweiten Platz offen, ohne dessen Namen doppelt zu vergeben', () => {
    expect(monitore(gegeben('monitor'))).toEqual([['monitor-2', 1, null]])
    expect(monitore(gegeben('monitor', 2))).toEqual([])
  })

  test('ein selbst gewählter Zweitmonitor ersetzt nicht den zum Spielen', () => {
    expect(monitore(gegeben('monitor-neben'))).toEqual([['monitor', 1, 'fhd']])
  })

  test('hat der vorhandene Prozessor keine Grafikeinheit, braucht auch ein Office-PC eine Grafikkarte', () => {
    const kategorien = (grafik: boolean | null) => leiteBedarfAb(officeAntworten, [gegeben('cpu', 1, { grafik })]).plaetze.map((p) => p.kategorie)
    expect(kategorien(false)).toContain('grafikkarte')
    expect(kategorien(true)).not.toContain('grafikkarte')
    expect(kategorien(null)).not.toContain('grafikkarte')
  })
})
