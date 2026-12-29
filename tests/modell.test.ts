import { describe, expect, test } from 'vitest'
import { KATEGORIEN, KATEGORIE_NAMEN, antwortenSchema, euro, festeEinheiten, leeresProdukt, produktSchema, setupSchema } from '../src/logik/modell'

const netzteil = {
  id: 'netzteil-test',
  kategorie: 'netzteil',
  hersteller: 'Test',
  modell: 'N 550',
  preis: { cent: 5690, datum: '2026-12-29', haendler: 'Shop', url: 'https://example.com/n', lieferbar: true },
  quellen: [{ url: 'https://example.com/n', abgerufen: '2026-12-29', felder: ['watt'] }],
  farbe: null,
  rgb: null,
  daten: { watt: 550, format: 'ATX', laengeMm: null, effizienz: null },
}

test('fehlende technische Daten sind erlaubt und bleiben null', () => {
  const p = produktSchema.parse(netzteil)
  expect(p.kategorie === 'netzteil' && p.daten.laengeMm).toBeNull()
})

test('ein Produkt ohne belegten Preis ist erlaubt', () => {
  expect(produktSchema.parse({ ...netzteil, preis: null }).preis).toBeNull()
})

test('ein Preis ohne Quelle wird abgelehnt', () => {
  const { url: _, ...ohneUrl } = netzteil.preis
  expect(produktSchema.safeParse({ ...netzteil, preis: ohneUrl }).success).toBe(false)
})

test('ein Preis ohne Datum wird abgelehnt', () => {
  const { datum: _, ...ohneDatum } = netzteil.preis
  expect(produktSchema.safeParse({ ...netzteil, preis: ohneDatum }).success).toBe(false)
})

test('Tippfehler in technischen Feldern fallen auf', () => {
  expect(produktSchema.safeParse({ ...netzteil, daten: { ...netzteil.daten, wat: 550 } }).success).toBe(false)
})

test('eine unbekannte Kategorie wird abgelehnt', () => {
  expect(produktSchema.safeParse({ ...netzteil, kategorie: 'toaster' }).success).toBe(false)
})

test('ein vorhandenes Teil startet mit lauter unbekannten Werten und nimmt bekannte auf', () => {
  const ram = leeresProdukt('ram', 'Mein RAM', { typ: 'DDR4' })
  expect(ram.daten).toEqual({ typ: 'DDR4', module: null, gbProModul: null, gbGesamt: null, mts: null })
  expect(ram.preis).toBeNull()
})

test('zu jeder Kategorie gibt es ein leeres Produkt, einen Namen und ein gültiges Schema', () => {
  expect(KATEGORIEN).toHaveLength(26)
  for (const k of KATEGORIEN) {
    expect(KATEGORIE_NAMEN[k]).toBeTruthy()
    expect(produktSchema.parse(leeresProdukt(k, 'Test')).kategorie).toBe(k)
  }
})

test('ein Laptop ohne eigene Grafikkarte hat 0 GB Grafikspeicher, das ist etwas anderes als unbekannt', () => {
  expect(leeresProdukt('laptop', 'L', { vramGb: 0 }).daten).toMatchObject({ vramGb: 0, ramGb: null })
})

const antworten = {
  budgetCent: 150000,
  umfang: ['pc', 'monitor'],
  vorhanden: [],
  zwecke: ['gaming'],
  gaming: { spiele: ['cs2'], aufloesung: 'fhd', zielFps: 144, grafik: 'mittel' },
  office: null,
  vorlieben: { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true },
}

test('Gaming braucht Angaben zu den Spielen', () => {
  expect(antwortenSchema.safeParse(antworten).success).toBe(true)
  expect(antwortenSchema.safeParse({ ...antworten, gaming: null }).success).toBe(false)
  expect(antwortenSchema.safeParse({ ...antworten, gaming: { ...antworten.gaming, spiele: [] } }).success).toBe(false)
})

test.each([
  ['schule', { faecher: ['texte'], unterwegs: false }],
  ['programmieren', { arten: ['web'], monitore: 2, stundenProTag: 6 }],
  ['video', { arten: ['foto'] }],
  ['streaming', { kamera: true }],
  ['server', { dienste: ['backup'], speicherTb: 4, ausfallsicher: true, geraet: 'nas' }],
])('der Zweck %s braucht seine eigenen Angaben', (zweck, angaben) => {
  const mit = (x: unknown) => antwortenSchema.safeParse({ ...antworten, zwecke: [zweck], gaming: null, [zweck]: x })
  expect(mit(angaben).error).toBeUndefined()
  expect(mit(null).success).toBe(false)
  for (const [feld, wert] of Object.entries(angaben)) if (Array.isArray(wert)) expect(mit({ ...angaben, [feld]: [] }).success).toBe(false)
})

test('ohne Zweck oder ohne Umfang sind die Antworten unvollständig', () => {
  expect(antwortenSchema.safeParse({ ...antworten, zwecke: [] }).success).toBe(false)
  expect(antwortenSchema.safeParse({ ...antworten, umfang: [] }).success).toBe(false)
})

test('private Kaufdaten stehen getrennt von den übrigen Angaben einer Position', () => {
  const setup = setupSchema.parse({
    version: 1,
    id: 's1',
    name: 'Mein Setup',
    budgetCent: 150000,
    antworten,
    positionen: [
      {
        id: 'p1',
        kategorie: 'netzteil',
        menge: 1,
        teil: { art: 'katalog', produktId: 'netzteil-test' },
        status: 'will',
        fixiert: false,
        begruendung: 'Reicht mit Reserve.',
        privat: { bezahltCent: 5000, kaufdatum: null, haendler: null, garantieEnde: null, notiz: 'geheim', wertCent: null },
      },
    ],
  })
  const { privat, ...oeffentlich } = setup.positionen[0]!
  expect(privat?.notiz).toBe('geheim')
  expect(JSON.stringify(oeffentlich)).not.toContain('geheim')
})

describe('Beträge und Einheiten brechen nicht um', () => {
  test('das Euro-Zeichen hängt mit geschütztem Leerzeichen am Betrag', () => {
    expect(euro(168907)).toBe('1.689,07 €')
    expect(euro(0)).toBe('0,00 €')
  })

  test('Einheiten hängen an ihrer Zahl, andere Wörter nicht', () => {
    expect(festeEinheiten('höchstens rund 308 W, dieses Netzteil liefert 550 W und mehr')).toBe('höchstens rund 308 W, dieses Netzteil liefert 550 W und mehr')
    expect(festeEinheiten('32 GB DDR5-6000 (2 × 16 GB)')).toBe('32 GB DDR5-6000 (2 × 16 GB)')
    expect(festeEinheiten('2 Plätze, 6 Kerne, 24 Watt')).toBe('2 Plätze, 6 Kerne, 24 Watt')
  })
})

describe('Setups ohne Assistent', () => {
  const setup = { version: 1, id: 'plan', name: 'Mein Plan', budgetCent: null, gaming: null, antworten: null, positionen: [] }

  test('ein leeres Setup ohne Budget ist gültig', () => {
    expect(setupSchema.safeParse(setup).error).toBeUndefined()
  })

  test('ein Setup aus Phase 1 ohne Spiele-Angabe lässt sich weiter laden', () => {
    const { gaming: _, ...alt } = setup
    expect(setupSchema.parse({ ...alt, budgetCent: 150000 })).toMatchObject({ gaming: null, budgetCent: 150000 })
  })

  test('ein eigener Preis braucht weder Händler noch Link, ein Link muss aber https sein', () => {
    const mitPreis = (url: string | null) => produktSchema.safeParse({ ...netzteil, preis: { cent: 5000, datum: '2026-12-29', haendler: null, url, lieferbar: null } }).success
    expect(mitPreis(null)).toBe(true)
    expect(mitPreis('https://example.com')).toBe(true)
    expect(mitPreis('javascript:alert(1)')).toBe(false)
  })
})
