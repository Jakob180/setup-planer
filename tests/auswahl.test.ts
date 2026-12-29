import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { filtere, kandidaten, kurzdaten, leererFilter, merkmale, sortierungen, type Filter, type Kandidat } from '../src/logik/auswahl'
import { leeresSetup, setze } from '../src/logik/bauen'
import type { Welt } from '../src/logik/empfehlung'
import { KATEGORIEN, leeresProdukt, type DatenVon, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'

/** Kleiner, erfundener Katalog, damit die Erwartungen nicht an echten Preisen hängen */
function ware<K extends Kategorie>(kategorie: K, id: string, cent: number | null, daten: Partial<DatenVon<K>>, rest: Partial<Produkt> = {}): Produkt {
  const preis = cent === null ? null : { cent, datum: '2026-12-01', haendler: 'Test', url: 'https://test.at', lieferbar: true }
  return { ...leeresProdukt(kategorie, id, daten), id, hersteller: 'Marke', preis, ...rest } as Produkt
}
const amd = ware('cpu', 'amd-am5', 20000, { sockel: 'AM5', ramTypen: ['DDR5'], kerne: 6, grafik: false, kuehlerDabei: false, chip: 'ryzen-5-7600x' })
const intel = ware('cpu', 'intel-1700', 15000, { sockel: 'LGA1700', ramTypen: ['DDR4', 'DDR5'], kerne: 10 }, { hersteller: 'Größe' })
const raetsel = ware('cpu', 'raetsel', null, {})
const boardAm5 = ware('mainboard', 'board-am5', 12000, { sockel: 'AM5', ramTyp: 'DDR5', wlan: true })
const boardIntel = ware('mainboard', 'board-1700', 9000, { sockel: 'LGA1700', ramTyp: 'DDR4', wlan: false })
const monitore = [
  ware('monitor', 'klein', 10000, { zoll: 23.8, aufloesung: 'fhd', hz: 100 }, { farbe: 'schwarz' }),
  ware('monitor', 'gross', 30000, { zoll: 27, aufloesung: 'wqhd', hz: 180 }, { farbe: 'weiß' }),
  ware('monitor', 'mittel', 20000, { zoll: 27, aufloesung: 'wqhd', hz: 60 }),
]
const welt: Welt = { katalog: [amd, intel, raetsel, boardAm5, boardIntel, ...monitore], fps: fpsTabellen }

const leer = leeresSetup('plan', 'Plan')
const mit = (setup: Setup, p: Produkt) => setze(setup, { kategorie: p.kategorie, teil: { art: 'katalog', produktId: p.id } }, welt)
const urteile = (liste: Kandidat[]) => Object.fromEntries(liste.map((k) => [k.produkt.id, k.urteil]))
const ids = (liste: Kandidat[]) => liste.map((k) => k.produkt.id)
const zeige = (liste: Kandidat[], f: Partial<Filter>) => ids(filtere(liste, { ...leererFilter, ...f }))

describe('Kandidaten', () => {
  const setup = mit(leer, boardAm5)

  test('jeder wird gegen das Setup geprüft, mit Erklärung', () => {
    const liste = kandidaten(setup, welt, 'cpu')
    expect(urteile(liste)).toEqual({ 'amd-am5': 'ok', 'intel-1700': 'fehler', raetsel: 'nicht-pruefbar' })
    expect(liste.find((k) => k.produkt === intel)!.hinweise[0]!.erklaerung).toContain('LGA1700')
  })

  test('was einfach noch nicht gewählt ist, spricht nicht gegen einen Prozessor', () => {
    // Er braucht Kühler und Grafikkarte. Beides kommt eben noch.
    expect(urteile(kandidaten(leer, welt, 'cpu'))['amd-am5']).toBe('ok')
  })

  test('das bisherige Teil auf dem Platz zählt nicht mit, ein zusätzliches schon', () => {
    const vierzig = ware('ram', 'kit', 5000, { typ: 'DDR5', module: 2, gbGesamt: 32 })
    const w = { ...welt, katalog: [...welt.katalog, vierzig, { ...boardAm5, id: 'zwei-plaetze', daten: { ...boardAm5.daten, ramPlaetze: 2, ramMaxGb: 128 } } as Produkt] }
    const s = ['zwei-plaetze', 'kit'].reduce((x, id) => setze(x, { kategorie: id === 'kit' ? 'ram' : 'mainboard', teil: { art: 'katalog', produktId: id } }, w), leer)
    expect(urteile(kandidaten(s, w, 'ram', 'ram'))).toEqual({ kit: 'ok' })
    expect(urteile(kandidaten(s, w, 'ram'))).toEqual({ kit: 'fehler' })
  })

  test('der Preisunterschied gilt gegenüber dem jetzigen Teil', () => {
    const s = mit(setup, amd)
    const liste = kandidaten(s, welt, 'cpu', 'cpu')
    expect(liste.map((k) => [k.produkt.id, k.unterschiedCent, k.gewaehlt])).toEqual([['amd-am5', 0, true], ['intel-1700', -5000, false], ['raetsel', null, false]])
    expect(kandidaten(setup, welt, 'cpu')[0]!.unterschiedCent).toBe(20000)
  })
})

describe('Suchen, filtern, sortieren', () => {
  const liste = kandidaten(leer, welt, 'monitor')
  const cpus = kandidaten(mit(leer, boardAm5), welt, 'cpu')

  test('die Suche findet alle Wörter, auch in den technischen Daten, ohne auf Umlaute zu achten', () => {
    expect(zeige(liste, { suche: 'marke WQHD 180' })).toEqual(['gross'])
    expect(zeige(liste, { suche: 'weiss' })).toEqual(['gross'])
    expect(zeige(cpus, { suche: 'grosse', nurPassendes: false })).toEqual(['intel-1700'])
    expect(zeige(liste, { suche: 'gibtesnicht' })).toEqual([])
  })

  test('nur Passendes blendet Fehler aus, nicht das Ungewisse', () => {
    expect(zeige(cpus, { nurPassendes: true }).toSorted()).toEqual(['amd-am5', 'raetsel'])
    expect(zeige(cpus, { nurPassendes: false })).toHaveLength(3)
  })

  test('mit Höchstpreis fallen auch Teile ohne Preis weg', () => {
    expect(zeige(cpus, { hoechstCent: 18000, nurPassendes: false })).toEqual(['intel-1700'])
  })

  test('Filter gibt es nur, wo es etwas zu unterscheiden gibt', () => {
    const felder = merkmale(liste).map((m) => m.feld)
    expect(felder).toContain('aufloesung')
    expect(felder).not.toContain('hersteller')
    expect(merkmale(liste).find((m) => m.feld === 'aufloesung')!.werte).toEqual([{ wert: 'fhd', text: 'Full HD', anzahl: 1 }, { wert: 'wqhd', text: 'WQHD', anzahl: 2 }])
  })

  test('Unbekanntes ist ein eigener Wert', () => {
    expect(merkmale(liste).find((m) => m.feld === 'farbe')!.werte.at(-1)).toEqual({ wert: '', text: 'Nicht angegeben', anzahl: 1 })
    expect(zeige(liste, { merkmale: { farbe: '' } })).toEqual(['mittel'])
  })

  test('mehrere Filter gelten zugleich', () => {
    expect(zeige(liste, { merkmale: { aufloesung: 'wqhd', farbe: 'weiß' } })).toEqual(['gross'])
  })

  test('sortiert wird nach Preis, Name oder Leistung, Unbekanntes kommt ans Ende', () => {
    expect(zeige(liste, { sortierung: 'preis-auf' })).toEqual(['klein', 'mittel', 'gross'])
    expect(zeige(liste, { sortierung: 'preis-ab' })).toEqual(['gross', 'mittel', 'klein'])
    expect(zeige(liste, { sortierung: 'name' })).toEqual(['gross', 'klein', 'mittel'])
    expect(zeige(liste, { sortierung: 'leistung' })).toEqual(['gross', 'klein', 'mittel'])
    expect(zeige(cpus, { sortierung: 'preis-ab', nurPassendes: false }).at(-1)).toBe('raetsel')
  })

  test('nach Leistung lässt sich nur ordnen, wo sie bekannt ist', () => {
    expect(sortierungen(liste)).toContain('leistung')
    expect(sortierungen(kandidaten(leer, welt, 'mainboard'))).not.toContain('leistung')
  })
})

describe('Filter im echten Katalog', () => {
  const echt = (k: Kategorie) => merkmale(kandidaten(leer, { katalog, fps: fpsTabellen }, k))
  const texte = (k: Kategorie, feld: string) => echt(k).find((m) => m.feld === feld)?.werte.map((w) => w.text)

  test('auch neben dem PC lässt sich nach dem Wichtigsten filtern', () => {
    expect(texte('webcam', 'aufloesung')).toEqual(['HD', 'Full HD', '4K'])
    expect(texte('laptop', 'vramGb')![0]).toBe('Keine eigene Grafikkarte')
    expect(texte('tisch', 'stehhoehe')).toEqual(expect.arrayContaining(['Ja', 'Nein']))
    expect(texte('festplatte', 'gb')).toContain('4 TB')
    expect(texte('licht', 'art')).toContain('Videoleuchte')
    for (const k of ['nas', 'netzwerk', 'tasche', 'kabel', 'zubehoer'] as const) expect(echt(k).length, k).toBeGreaterThan(1)
  })

  test('jeder Wert hat einen lesbaren Namen', () => {
    for (const k of KATEGORIEN) for (const m of echt(k)) for (const w of m.werte) expect(w.text, `${k} ${m.feld} ${w.wert}`).toMatch(/^(?!.*(undefined|null|true|false)).+/)
  })
})

describe('Kurzdaten', () => {
  test('nennen das Wichtigste und lassen Unbekanntes weg', () => {
    expect(kurzdaten(amd)).toBe('6 Kerne, Sockel AM5')
    expect(kurzdaten(raetsel)).toBe('')
    expect(kurzdaten(monitore[1]!)).toBe('27 Zoll, WQHD, 180 Hz')
  })

  test('jede Kategorie im echten Katalog hat welche', () => {
    for (const k of KATEGORIEN) expect(kurzdaten(katalog.find((p) => p.kategorie === k)!), k).not.toBe('')
  })
})
