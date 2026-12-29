import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { filtere, kandidaten, leererFilter } from '../src/logik/auswahl'
import { leeresSetup, marktplaetze, setze } from '../src/logik/bauen'
import { OPENDB, ausDatenbank, entpacke, ohneKatalog, suchname, type Datenbankdatei } from '../src/logik/datenbank'
import { leeresProdukt, produktSchema, setupSchema, type Kategorie, type Produkt } from '../src/logik/modell'
import { preissuche } from '../src/logik/preise'
import { ORDNER, type OpendbKategorie } from '../werkzeuge/opendb/uebersetze.ts'

const ordner = new URL('../daten/opendb/', import.meta.url)
const datei = (k: Kategorie) => JSON.parse(readFileSync(new URL(`${k}.json`, ordner), 'utf8')) as Datenbankdatei
const VORHANDEN = Object.keys(ORDNER) as OpendbKategorie[]
const teile = Object.fromEntries(VORHANDEN.map((k) => [k, entpacke(k, datei(k))])) as Record<OpendbKategorie, Produkt[]>
const welt = { katalog, fps: fpsTabellen }
const suche = (k: OpendbKategorie, text: string) => filtere(kandidaten(leeresSetup('plan', 'Plan'), welt, k, undefined, teile[k]), { ...leererFilter, suche: text }).map((x) => `${x.produkt.hersteller} ${x.produkt.modell}`)

describe('Dateien', () => {
  test('zu jeder Kategorie, die dort vorkommt, gibt es eine, und die Lizenz liegt daneben', () => {
    expect(readdirSync(ordner).toSorted()).toEqual(['LIZENZ.md', ...VORHANDEN.map((k) => `${k}.json`)].toSorted())
    for (const k of VORHANDEN) expect(datei(k), k).toMatchObject({ quelle: OPENDB.url, version: OPENDB.version, abgerufen: OPENDB.abgerufen })
  })

  test('die Anzahl, mit der wir werben, stimmt auf Tausend genau', () => {
    expect(Math.round(VORHANDEN.reduce((n, k) => n + teile[k].length, 0) / 1000) * 1000).toBe(OPENDB.rundTeile)
  })

  test.each(VORHANDEN)('%s: jedes Teil entspricht dem Schema und nennt seine Quelle', (k) => {
    const falsch = teile[k].filter((p) => !produktSchema.safeParse(p).success || p.kategorie !== k || !ausDatenbank(p) || p.preis)
    expect(falsch.slice(0, 3)).toEqual([])
    expect(new Set(teile[k].map((p) => p.id)).size).toBe(teile[k].length)
  })

  test('zu jedem Chip mit Messwerten gibt es Teile, und kein Chip ist erfunden', () => {
    const chips = (k: 'cpu' | 'grafikkarte') => [...new Set(teile[k].flatMap((p) => ('chip' in p.daten && p.daten.chip) || []))].toSorted()
    expect(chips('cpu')).toEqual(fpsTabellen.prozessoren.map((p) => p.chip).toSorted())
    expect(chips('grafikkarte')).toEqual(fpsTabellen.karten.map((p) => p.chip).toSorted())
  })

  // Der Beleg, dass man den übernommenen Feldern trauen kann. Schlägt er nach einem neuen Stand fehl, zuerst hier nachsehen.
  test.each([
    ['cpu', 'amd-ryzen-5-5600', 'AMD Ryzen 5 5600'], ['cpu', 'amd-ryzen-5-9600x', 'AMD Ryzen 5 9600X'],
    ['cpu', 'amd-ryzen-7-7800x3d', 'AMD Ryzen 7 7800X3D'], ['cpu', 'intel-core-i3-14100', 'Intel Core i3 14100'],
    ['mainboard', 'asus-prime-h610m-a-wifi-d4', 'ASUS H610 PRIME H610M-A WIFI D4-CSM DDR4 Micro ATX'],
    ['ram', 'patriot-viper-venom-32gb-ddr5-6000', 'Patriot Viper Venom 32GB (2x16GB) DDR5 6000 CL30 Black'],
    ['grafikkarte', 'asus-dual-rtx-5060-oc', 'ASUS Dual GeForce RTX 5060 8GB GDDR7 OC Edition Advanced'],
    ['grafikkarte', 'asus-dual-rtx-5070-oc', 'ASUS Dual GeForce RTX 5070 12GB GDDR7 OC Edition'],
    ['ssd', 'kingston-nv3-1tb', 'Kingston NV3 PCIe 4.0 NVMe SSD 2280 1TB'],
    ['gehaeuse', 'be-quiet-pure-base-501-airflow', 'be quiet! Pure Base 501 Airflow ATX Mid Tower Black'],
    ['monitor', 'gigabyte-m27up-ice', 'Gigabyte M27UP ICE — White'],
    ['maus', 'logitech-g203-lightsync', 'Logitech G203 Lightsync Wired Optical Mouse'],
    ['tisch', 'ikea-lagkapten-adils-120', 'IKEA LAGKAPTEN / ADILS Desk 120 × 60 cm'], ['tisch', 'ikea-torald', 'IKEA TORALD Desk 65 × 40 cm'],
    ['festplatte', 'wd-red-plus-8tb', 'Western Digital Red Plus 8TB HDD 3.5" 5640RPM SATA'], ['festplatte', 'wd-red-plus-12tb', 'Western Digital Red Plus 12TB HDD 7200RPM 3.5" SATA'],
    ['webcam', 'logitech-c270', 'Logitech C270 720p Webcam'],
  ] as const)('%s: %s stimmt mit unseren belegten Daten überein', (k, id, name) => {
    const unser = katalog.find((p) => p.id === id)!.daten as Record<string, unknown>
    const dort = teile[k].find((p) => `${p.hersteller} ${p.modell}` === name)!.daten as Record<string, unknown>
    const beide = Object.keys(unser).filter((f) => f !== 'panel' && unser[f] !== null && dort[f] !== null)
    expect(beide.length).toBeGreaterThan(0)
    // Bei Listen darf die Datenbank mehr kennen, zum Beispiel einen USB-C-Anschluss, den der Shop nicht nennt.
    const erwartet = beide.map((f) => [f, Array.isArray(unser[f]) ? expect.arrayContaining(unser[f] as unknown[]) : unser[f]])
    expect(Object.fromEntries(beide.map((f) => [f, dort[f]]))).toEqual(Object.fromEntries(erwartet))
  })
})

describe('Suchen', () => {
  test.each([
    ['cpu', 'i5-12400F', 'Intel Core i5 12400F'], ['cpu', 'ryzen 5 5600x', 'AMD Ryzen 5 5600X'], ['cpu', '8700k', 'Intel Core i7 8700K'],
    ['grafikkarte', 'rtx3060 asus', 'RTX 3060'], ['grafikkarte', 'rx 580 sapphire', 'RX 580'], ['ram', 'corsair 16gb ddr4 3200', 'Corsair'],
    ['gehaeuse', 'nzxt h510', 'H510'], ['monitor', 'vg27aq', 'VG27AQ'], ['tastatur', 'g915', 'G915'], ['maus', 'g502 hero', 'G502'],
    ['tisch', 'lagkapten 140', 'LAGKAPTEN'], ['stuhl', 'titan evo', 'TITAN Evo'], ['mikrofon', 'blue yeti', 'Yeti'], ['festplatte', 'ironwolf 8tb', 'IronWolf'],
    ['webcam', 'c920', 'C920'], ['laptop', 'zephyrus g16', 'Zephyrus G16'], ['lautsprecher', 'pebble', 'Pebble'], ['zubehoer', 'qck', 'QcK'],
  ] as const)('%s: „%s“ findet %s ganz vorn', (k, text, erwartet) => {
    expect(suche(k, text)[0]).toContain(erwartet)
  })

  test('wer genau trifft, steht vor den Varianten', () => {
    expect(suche('cpu', 'i5 12400').slice(0, 2)).toEqual(['Intel Core i5 12400', 'Intel Core i5 12400F'])
  })

  test('der Katalog steht vorn, weil er Preise hat, und kommt nicht doppelt vor', () => {
    const treffer = suche('cpu', 'ryzen 5 5600')
    expect(treffer[0]).toBe('AMD Ryzen 5 5600 (Boxed)')
    expect(treffer).toContain('AMD Ryzen 5 5600')
    expect(ohneKatalog(teile.cpu, katalog).map((p) => p.modell)).not.toContain('Ryzen 5 5600')
    expect(ohneKatalog(teile.cpu, katalog).map((p) => p.modell)).toContain('Ryzen 5 5600X')
  })
})

test('ein gefundenes Teil wird wie ein eigenes übernommen, geprüft und lässt sich speichern', () => {
  const karte = teile.grafikkarte.find((p) => p.modell.includes('RTX 5090'))!
  const nimm = (s: ReturnType<typeof leeresSetup>, p: Produkt) => setze(s, { kategorie: p.kategorie, teil: { art: 'eigen', produkt: p } }, welt)
  const setup = nimm(leeresSetup('plan', 'Plan'), karte)
  expect(setupSchema.parse(JSON.parse(JSON.stringify(setup)))).toEqual(setup)
  expect(kandidaten(setup, welt, 'grafikkarte', 'grafikkarte', teile.grafikkarte).find((k) => k.gewaehlt)?.produkt.id).toBe(karte.id)
  const klein = teile.netzteil.find((p) => (p.daten as { watt: number }).watt === 450)!
  expect(kandidaten(setup, welt, 'netzteil', undefined, [klein]).find((k) => k.produkt === klein)?.urteil).toBe('fehler')
})

describe('Links nach draußen', () => {
  // Shops kennen die langen Namen der Datenbank nicht, mit zu vielen Wörtern findet man nichts.
  test.each([
    ['kuehler', 'Noctua NH-D15 Air 165 mm 82.5 CFM', 'Noctua NH-D15'],
    ['mainboard', 'MSI B550 MAG TOMAHAWK MAX WIFI AM4 DDR4 ATX', 'MSI B550 MAG TOMAHAWK MAX WIFI'],
    ['mainboard', 'ASRock Z270 Fatal1ty Gaming-ITX/ac DDR4 Mini ITX', 'ASRock Z270 Fatal1ty Gaming-ITX/ac'],
    ['ram', 'Corsair Vengeance LPX 16GB (2x8GB) DDR4 3200 CL16 Black', 'Corsair Vengeance LPX 16GB DDR4 3200 CL16'],
    ['grafikkarte', 'ASUS DUAL GeForce RTX 3060 8GB GDDR6 Black', 'ASUS DUAL GeForce RTX 3060 8GB'],
    ['ssd', 'Kingston NV2 1TB SSD M.2-2280 PCIe 4.0 x4 NVMe', 'Kingston NV2 1TB'],
    ['ssd', 'Crucial MX500 1TB SSD 2.5" SATA', 'Crucial MX500 1TB'],
    ['netzteil', 'be quiet! Pure Power 12 Black 550W Non-Modular 80+ Gold', 'be quiet! Pure Power 12 550W'],
    ['gehaeuse', 'be quiet! Pure Base 500 ATX Mid Tower Black with Tempered Glass Side Panel', 'be quiet! Pure Base 500'],
    ['monitor', 'AOC 24G2 23.8" 1080p 144Hz IPS Monitor', 'AOC 24G2'],
    ['tastatur', 'Razer Huntsman Elite RGB Wired Gaming Keyboard', 'Razer Huntsman Elite'],
    ['maus', 'Logitech G502 Hero K/DA Wired Optical Gaming Mouse', 'Logitech G502 Hero K/DA'],
  ] as const)('%s: %s', (k, name, kurz) => {
    const p = teile[k].find((x) => `${x.hersteller} ${x.modell}` === name)!
    expect(suchname(p)).toBe(kurz)
    expect(marktplaetze(p)[0]!.url).toContain(encodeURIComponent(kurz))
  })

  test('es bleibt immer etwas zum Suchen übrig', () => {
    for (const k of VORHANDEN) for (const p of teile[k]) expect(suchname(p).length, `${p.hersteller} ${p.modell}`).toBeGreaterThan(2)
  })

  test('eigene Namen bleiben, wie sie sind, und der Preisvergleich bekommt nur den Namen', () => {
    const p = { ...leeresProdukt('maus', 'G502 Black & Co'), hersteller: 'Logitech' }
    expect(suchname(p)).toBe('Logitech G502 Black & Co')
    expect(preissuche(p)).toBe('https://geizhals.at/?fs=Logitech%20G502%20Black%20%26%20Co')
  })
})
