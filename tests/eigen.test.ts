import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { ECKDATEN, alsEingabe, eigenesProdukt, leereEingabe, type EigeneEingabe } from '../src/logik/eigen'
import { pruefe } from '../src/logik/kompatibilitaet'
import { KATEGORIEN, leeresProdukt, produktSchema, type Kategorie, type Produkt } from '../src/logik/modell'

const HEUTE = '2026-12-29'
const mache = (e: Partial<EigeneEingabe> & Pick<EigeneEingabe, 'kategorie'>) => eigenesProdukt({ ...leereEingabe(e.kategorie), ...e }, katalog, HEUTE)
const produkt = (e: Parameters<typeof mache>[0]) => {
  const x = mache(e)
  if ('fehler' in x) throw new Error(JSON.stringify(x.fehler))
  return x.produkt
}

describe('Name, Preis und Link', () => {
  test('alle drei landen im Produkt, der Preis mit dem heutigen Datum', () => {
    const p = produkt({ kategorie: 'maus', name: ' Meine Maus ', preis: '49,90', link: 'https://shop.at/maus' })
    expect(p).toMatchObject({ modell: 'Meine Maus', preis: { cent: 4990, datum: HEUTE, haendler: 'shop.at', url: 'https://shop.at/maus' } })
  })

  test('Preis und Link dürfen fehlen', () => {
    expect(produkt({ kategorie: 'maus', name: 'M' }).preis).toBeNull()
    expect(produkt({ kategorie: 'maus', name: 'M', preis: '20' }).preis).toMatchObject({ cent: 2000, url: null, haendler: null })
  })

  test('ein Link ohne https:// wird ergänzt', () => {
    expect(produkt({ kategorie: 'maus', name: 'M', preis: '20', link: 'www.shop.at/x' }).preis).toMatchObject({ url: 'https://www.shop.at/x', haendler: 'shop.at' })
  })

  test.each([
    ['name', { name: '' }], ['preis', { preis: 'viel' }], ['preis', { preis: '-5' }],
    ['link', { link: 'javascript:alert(1)', preis: '5' }], ['link', { link: 'kein link', preis: '5' }],
    ['preis', { link: 'https://shop.at', preis: '' }],
  ])('Fehler beim Feld %s: %o', (feld, eingabe) => {
    const x = mache({ kategorie: 'maus', name: 'M', ...eingabe })
    expect('fehler' in x && Object.keys(x.fehler)).toEqual([feld])
  })
})

describe('Eckdaten', () => {
  test('Angaben werden übernommen, der Rest bleibt unbekannt', () => {
    expect(produkt({ kategorie: 'cpu', name: 'Alt', eckdaten: { sockel: 'AM4', kerne: '6' } })).toMatchObject({ daten: { sockel: 'AM4', kerne: 6, tdpW: null } })
  })

  test('ein bekannter Chip bringt Name und Daten mit, aber keinen Preis und keine Verpackungsdaten', () => {
    expect(produkt({ kategorie: 'cpu', eckdaten: { chip: 'ryzen-5-5600' } })).toMatchObject({
      modell: 'AMD Ryzen 5 5600', preis: null, daten: { sockel: 'AM4', kerne: 6, tdpW: 65, kuehlerDabei: null },
    })
  })

  test('Unsinn in einem Zahlenfeld wird gemeldet', () => {
    const x = mache({ kategorie: 'netzteil', name: 'Altes', eckdaten: { watt: 'viel' } })
    expect('fehler' in x && x.fehler.watt).toMatch(/Zahl/)
  })

  test('Zahlen so, wie man sie schreibt: Tausenderpunkt und, wo es sinnvoll ist, Komma', () => {
    expect(produkt({ kategorie: 'festplatte', name: 'P', eckdaten: { gb: '4.000' } })).toMatchObject({ daten: { gb: 4000 } })
    expect(produkt({ kategorie: 'laptop', name: 'L', eckdaten: { zoll: '15,6', ramGb: '16' } })).toMatchObject({ daten: { zoll: 15.6, ramGb: 16 } })
    expect('fehler' in mache({ kategorie: 'laptop', name: 'L', eckdaten: { ramGb: '15,6' } })).toBe(true)
  })

  test('zu allem, was die Prüfregeln brauchen, gibt es eine Frage', () => {
    const felder = (k: Kategorie) => ECKDATEN[k]?.map((f) => f.feld)
    expect(felder('laptop')).toEqual(expect.arrayContaining(['zoll', 'bildAusgaenge']))
    expect(felder('nas')).toContain('schaechte')
    expect(felder('mainboard')).toContain('sataPlaetze')
    expect(felder('gehaeuse')).toContain('festplattenPlaetze')
    expect(felder('monitor')).toContain('zoll')
    expect(felder('tisch')).toContain('breiteCm')
    expect(felder('tasche')).toContain('maxZoll')
    expect(felder('zubehoer')).toEqual(['art', 'maxZoll'])
    for (const k of ['festplatte', 'lautsprecher', 'mikrofon', 'webcam', 'stuhl', 'licht', 'netzwerk', 'kabel'] as const) expect(felder(k)?.length, k).toBeGreaterThan(0)
  })

  test('jede angebotene Antwort ergibt ein gültiges Produkt und lässt sich wieder bearbeiten', () => {
    for (const kategorie of KATEGORIEN) {
      for (const frage of ECKDATEN[kategorie] ?? []) {
        for (const wert of frage.optionen?.map((o) => o.wert) ?? ['100']) {
          const p = produkt({ kategorie, name: 'X', eckdaten: { [frage.feld]: wert } })
          expect(produktSchema.safeParse(p).success).toBe(true)
          expect(alsEingabe(p).eckdaten[frage.feld], `${kategorie}.${frage.feld}`).toBe(wert)
        }
      }
    }
  })

  test('ältere PCs lassen sich eintragen, die zwei Fassungen von LGA1151 gelten als verschieden', () => {
    const sockel = ECKDATEN.cpu!.find((f) => f.feld === 'sockel')!.optionen!.map((o) => o.wert)
    expect(sockel).toEqual(expect.arrayContaining(['LGA1150', 'LGA1200']))
    const [alt, neu] = sockel.filter((s) => s.startsWith('LGA1151'))
    const cpu = produkt({ kategorie: 'cpu', name: 'CPU', eckdaten: { sockel: alt! } })
    const board = (s: string) => produkt({ kategorie: 'mainboard', name: 'Board', eckdaten: { sockel: s, ramTyp: 'DDR3' } })
    const urteil = (s: string) => pruefe([{ produkt: cpu, menge: 1 }, { produkt: board(s), menge: 1 }]).find((p) => p.regel === 'sockel')?.ergebnis
    expect([urteil(alt!), urteil(neu!)]).toEqual(['ok', 'fehler'])
  })

  test('Bearbeiten und Speichern ohne Änderung ändert nichts', () => {
    const p = produkt({ kategorie: 'grafikkarte', name: 'Alte Karte', preis: '120,50', link: 'https://shop.at/k', eckdaten: { chip: 'rtx-3060', laengeMm: '240' } })
    expect(eigenesProdukt(alsEingabe(p), katalog, HEUTE)).toEqual({ produkt: p })
  })

  describe('ein Teil aus der Datenbank bearbeiten', () => {
    const quelle = (felder: string[]) => ({ url: 'https://example.org', abgerufen: HEUTE, felder })
    const kuehler = { ...leeresProdukt('kuehler', 'NH-D15', { sockel: ['AM4', 'AM5'], hoeheMm: 165 }), id: 'opendb-1', hersteller: 'Noctua', farbe: 'braun', quellen: [quelle(['sockel', 'hoeheMm', 'farbe'])] }
    const speichere = (p: Produkt, neu: Partial<EigeneEingabe>) => {
      const e = alsEingabe(p)
      const x = eigenesProdukt({ ...e, ...neu, eckdaten: { ...e.eckdaten, ...neu.eckdaten } }, katalog, '2027-01-05', p)
      if ('fehler' in x) throw new Error(JSON.stringify(x.fehler))
      return x.produkt
    }

    test('ohne Änderung bleibt alles, auch was das Formular nicht zeigen kann', () => {
      expect(speichere(kuehler, {})).toEqual(kuehler)
      const mitPreis = { ...kuehler, preis: { cent: 9990, datum: HEUTE, haendler: null, url: null, lieferbar: null } }
      expect(speichere(mitPreis, {})).toEqual(mitPreis)
    })

    test('geändert wird nur das eine Feld, und es zählt nicht mehr als Angabe der Datenbank', () => {
      expect(speichere(kuehler, { preis: '80', eckdaten: { hoeheMm: '168' } })).toMatchObject({
        id: 'opendb-1', hersteller: 'Noctua', preis: { cent: 8000, datum: '2027-01-05' }, daten: { sockel: ['AM4', 'AM5'], hoeheMm: 168 }, quellen: [quelle(['sockel', 'farbe'])],
      })
    })

    test('geleerte Felder werden unbekannt, ein neuer Sockel ersetzt den alten', () => {
      expect(speichere(kuehler, { eckdaten: { hoeheMm: '', sockel: 'LGA1700' } }).daten).toMatchObject({ hoeheMm: null, sockel: ['LGA1700'] })
    })

    test('ein anderes Modell bringt seine eigenen Daten mit und erbt nichts vom alten', () => {
      const cpu = leeresProdukt('cpu', 'Ryzen 5 5600', { chip: 'ryzen-5-5600', sockel: 'AM4', kerne: 6 })
      expect(speichere(cpu, { eckdaten: { chip: 'ryzen-7-7800x3d' } }).daten).toMatchObject({ sockel: 'AM5', kerne: 8 })
      // Dieser steht nicht im Katalog. Dann ist sein Sockel unbekannt, aber sicher nicht AM4.
      expect(speichere(cpu, { eckdaten: { chip: 'ryzen-5-7600x' } }).daten).toMatchObject({ chip: 'ryzen-5-7600x', sockel: null, kerne: null })
    })
  })

  test('zu jedem auswählbaren Prozessor und jeder Grafikkarte gibt es Messdaten', () => {
    const chips = (k: 'cpu' | 'grafikkarte') => ECKDATEN[k]!.find((f) => f.feld === 'chip')!.optionen!.map((o) => o.wert)
    expect(chips('cpu').toSorted()).toEqual(fpsTabellen.prozessoren.map((p) => p.chip).toSorted())
    expect(chips('grafikkarte').toSorted()).toEqual(fpsTabellen.karten.map((p) => p.chip).toSorted())
  })
})
