import { expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { leiteBedarfAb } from '../src/logik/bedarf'
import { begruende } from '../src/logik/begruendung'
import type { Teil } from '../src/logik/kompatibilitaet'
import type { Antworten } from '../src/logik/modell'
import { gamingAntworten, officeAntworten } from './hilfen'

const satz = (a: Antworten, id: string, ...weitere: string[]) => {
  const teile = [id, ...weitere].map((x): Teil => ({ produkt: katalog.find((p) => p.id === x)!, menge: 1 }))
  const produkt = teile[0]!.produkt
  const bedarf = leiteBedarfAb({ ...a, umfang: ['pc', 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem'] })
  const platz = bedarf.plaetze.find((p) => p.kategorie === produkt.kategorie) ?? { id: 'x', kategorie: produkt.kategorie, menge: 1 }
  return begruende(produkt, { platz, bedarf, teile, fps: fpsTabellen })
}

test('die Grafikkarte wird mit einem geschätzten Bereich für das anspruchsvollste Spiel begründet', () => {
  const a = { ...gamingAntworten, gaming: { ...gamingAntworten.gaming!, spiele: ['cs2' as const, 'cyberpunk' as const], grafik: 'hoch' as const } }
  expect(satz(a, 'asus-dual-rtx-5060-oc', 'amd-ryzen-5-9600x')).toBe('Schafft in Cyberpunk 2077 bei Full HD geschätzt 90 bis 110 FPS.')
})

test('ohne Messwert wird keine FPS-Zahl behauptet', () => {
  const a = { ...gamingAntworten, gaming: { ...gamingAntworten.gaming!, spiele: ['minecraft' as const] } }
  expect(satz(a, 'asus-dual-rtx-5060-oc', 'amd-ryzen-5-9600x')).not.toMatch(/\d+ FPS/)
})

test('Office-Prozessor: Die eingebaute Grafik ersetzt die Grafikkarte', () => {
  expect(satz(officeAntworten, 'intel-core-i3-14100')).toContain('Grafikeinheit')
})

test('das Netzteil nennt Verbrauch und Leistung', () => {
  const s = satz(gamingAntworten, 'be-quiet-system-power-11-550w', 'amd-ryzen-5-9600x', 'asus-dual-rtx-5060-oc')
  expect(s).toContain('550 W')
  expect(s).toContain('308 W')
})

test('liegt ein Monitor unter dem Ziel, steht das ehrlich dabei', () => {
  expect(satz(gamingAntworten, 'aoc-24g50f')).toContain('passend zu deinem Ziel')
  expect(satz(gamingAntworten, 'msi-pro-mp245pg')).toContain('statt der gewünschten 144')
})

test('ab 1000 GB steht die Größe in TB, große Zahlen haben einen Punkt', () => {
  expect(satz(gamingAntworten, 'kingston-nv3-1tb')).toMatch(/^1 TB/)
  expect(satz(gamingAntworten, 'logitech-g203-lightsync')).toContain('8.000 dpi')
})

test('vier Kerne werden bei anspruchsvollen Programmen nicht schöngeredet', () => {
  const a = { ...officeAntworten, office: { ...officeAntworten.office!, programme: ['viele-gleichzeitig' as const] } }
  expect(satz(a, 'intel-core-i3-14100')).toContain('6')
})

test.each(katalog)('$id: ein ganzer Satz ohne Lücken', (p) => {
  for (const a of [gamingAntworten, officeAntworten]) {
    const s = satz(a, p.id)
    expect(s).toMatch(/^[A-ZÄÖÜ0-9].{15,}\.$/)
    expect(s).not.toMatch(/null|undefined|NaN/)
  }
})

test('Windows wird mit seiner Sprache begründet', () => {
  const windows = katalog.find((p) => p.kategorie === 'betriebssystem')!
  expect(satz(gamingAntworten, windows.id)).toBe('Ein selbst gebauter PC kommt ohne Betriebssystem. Sprache: Deutsch.')
})
