import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { schaetzeFps, type FpsAnfrage, type FpsTabellen, type Schaetzung } from '../src/logik/fps'
import { AUFLOESUNGEN, GRAFIKSTUFEN, SPIELE } from '../src/logik/modell'

const mini: FpsTabellen = {
  spiele: [
    { id: 'cs2', name: 'CS2', stufen: { niedrig: 'N', mittel: 'M', hoch: 'H' }, limit: null },
    { id: 'gta5', name: 'GTA V', stufen: { niedrig: 'N', mittel: 'M', hoch: 'H' }, limit: { fps: 160, hinweis: 'Limit', quelle: 'https://example.com/limit' } },
  ],
  messungen: [
    { spiel: 'cs2', aufloesung: 'fhd', grafik: 'mittel', chip: 'mittelklasse', fps: 200, art: 'messwert', einstellung: 'Medium', testprozessor: 'Beste', hinweis: null, quelle: 'https://example.com/a' },
    { spiel: 'cs2', aufloesung: 'wqhd', grafik: 'hoch', chip: 'mittelklasse', fps: 80, art: 'messwert', einstellung: 'High', testprozessor: 'Beste', hinweis: null, quelle: 'https://example.com/b' },
    { spiel: 'gta5', aufloesung: 'fhd', grafik: 'hoch', chip: 'mittelklasse', fps: 150, art: 'mindestens', einstellung: 'High', testprozessor: 'Beste', hinweis: null, quelle: 'https://example.com/c' },
  ],
  karten: [
    { chip: 'einstieg', name: 'E', fhd: 25, wqhd: 20, uhd: 10, abgeleitet: null },
    { chip: 'mittelklasse', name: 'M', fhd: 50, wqhd: 40, uhd: 20, abgeleitet: null },
    { chip: 'oberklasse', name: 'O', fhd: 75, wqhd: 70, uhd: 60, abgeleitet: null },
  ],
  prozessoren: [
    { chip: 'beste', name: 'B', index: 100, grenzen: { cs2: 260 }, abgeleitet: null },
    { chip: 'halbe', name: 'H', index: 50, grenzen: {}, abgeleitet: null },
  ],
  grenzenQuellen: { cs2: 'https://example.com/cpu' },
}
const anfrage: FpsAnfrage = { spiel: 'cs2', aufloesung: 'fhd', grafik: 'mittel', karte: 'mittelklasse', prozessor: 'beste' }
const rechne = (a: Partial<FpsAnfrage>, t = mini) => schaetzeFps({ ...anfrage, ...a }, t)
const wert = (a: Partial<FpsAnfrage>, t = mini) => {
  const s = rechne(a, t)
  if (s.art === 'keine') throw new Error(`keine Schätzung: ${s.grund}`)
  return s
}

describe('Rechenweg', () => {
  test('direkt gemessen: 10 Prozent Streuung in beide Richtungen', () => {
    expect(wert({})).toMatchObject({ art: 'gemessen', von: 180, bis: 220, begrenztDurch: 'grafikkarte' })
  })

  test('andere Karte: über den Leistungsindex umgerechnet, 20 Prozent Streuung', () => {
    expect(wert({ karte: 'einstieg' })).toMatchObject({ art: 'umgerechnet', von: 80, bis: 120 })
  })

  test('ein schwacher Prozessor deckelt die FPS', () => {
    // Grenze der besten CPU 260, Index 50 → 130. Umgerechnet, deshalb 20 Prozent Streuung wie bei den Karten
    expect(wert({ prozessor: 'halbe' })).toMatchObject({ begrenztDurch: 'prozessor', richtwert: 130, von: 100, bis: 160 })
  })

  test('eine gemessene Grenze des Prozessors streut nur um 10 Prozent', () => {
    expect(wert({ karte: 'oberklasse' })).toMatchObject({ begrenztDurch: 'prozessor', richtwert: 260, von: 230, bis: 290 })
  })

  test('fehlt eine Messung, zählt der verwandte Prozessor mehr als der schnellste', () => {
    const t: FpsTabellen = { ...mini, prozessoren: [
      ...mini.prozessoren,
      { chip: 'schwester', name: 'S', index: 60, grenzen: { cs2: 120 }, abgeleitet: null },
      { chip: 'kleine-schwester', name: 'K', index: 45, grenzen: {}, vergleich: 'schwester', abgeleitet: { erklaerung: 'Verglichen', quelle: 'https://example.com/zweiter-test' } },
    ] }
    // 120 mal 45 durch 60, nicht 260 mal 0,45
    const s = wert({ prozessor: 'kleine-schwester' }, t)
    expect(s.richtwert).toBe(90)
    expect(s.quellen).toContain('https://example.com/zweiter-test')
  })

  test('ein Wert aus einem anderen Test geht vor, streut aber wie umgerechnet', () => {
    const t: FpsTabellen = { ...mini, prozessoren: [...mini.prozessoren, { chip: 'anders', name: 'A', index: 50, grenzen: {}, umgerechnet: { cs2: 100 }, abgeleitet: null }] }
    expect(wert({ prozessor: 'anders' }, t)).toMatchObject({ richtwert: 100, von: 80, bis: 120 })
  })

  test('nur schwerere Einstellungen gemessen: grober Rahmen mit Untergrenze', () => {
    // hoch in FHD fehlt; hoch in WQHD liefert die Untergrenze, mittel in FHD die Obergrenze
    const s = wert({ grafik: 'hoch' })
    expect(s.art).toBe('rahmen')
    expect(s.von).toBeLessThanOrEqual(80)
    expect(s.bis).toBeGreaterThanOrEqual(200)
  })

  test('das eingebaute Limit eines Spiels wird nie überschritten', () => {
    expect(wert({ spiel: 'gta5', grafik: 'hoch', karte: 'oberklasse' }).bis).toBe(160)
  })

  test('nur leichtere Einstellungen gemessen: keine Schätzung', () => {
    expect(rechne({ aufloesung: 'uhd', grafik: 'hoch' })).toEqual({ art: 'keine', grund: 'spiel' })
  })

  test('unbekannte Teile ergeben keine Schätzung statt einer erfundenen Zahl', () => {
    expect(rechne({ karte: 'gibt-es-nicht' })).toEqual({ art: 'keine', grund: 'grafikkarte' })
    expect(rechne({ spiel: 'minecraft' })).toEqual({ art: 'keine', grund: 'spiel' })
  })

  test('ohne bekannten Prozessor bleibt wenigstens die Obergrenze der Grafikkarte', () => {
    expect(rechne({ prozessor: null })).toEqual({ art: 'keine', grund: 'prozessor', hoechstens: 220 })
    expect(rechne({ prozessor: 'gibt-es-nicht', karte: 'einstieg' })).toEqual({ art: 'keine', grund: 'prozessor', hoechstens: 120 })
    // Das Limit im Spiel gilt auch hier.
    expect(rechne({ prozessor: null, spiel: 'gta5', grafik: 'hoch', karte: 'oberklasse' })).toEqual({ art: 'keine', grund: 'prozessor', hoechstens: 160 })
    // Ohne Messwerte zum Spiel hilft auch die Karte nicht.
    expect(rechne({ prozessor: null, spiel: 'minecraft' })).toEqual({ art: 'keine', grund: 'spiel' })
  })

  test('jede Schätzung nennt ihre Quellen', () => {
    expect(wert({}).quellen).toContain('https://example.com/a')
  })
})

describe('mit den echten Tabellen', () => {
  const karten = fpsTabellen.karten.toSorted((a, b) => a.fhd - b.fhd).map((k) => k.chip)
  const prozessoren = fpsTabellen.prozessoren.toSorted((a, b) => a.index - b.index).map((p) => p.chip)
  const faelle = SPIELE.flatMap((spiel) => AUFLOESUNGEN.flatMap((aufloesung) => GRAFIKSTUFEN.map((grafik) => ({ spiel, aufloesung, grafik }))))
  const echt = (a: Omit<FpsAnfrage, 'karte' | 'prozessor'>, karte: string, prozessor: string) => schaetzeFps({ ...a, karte, prozessor }, fpsTabellen)
  const bekannt = (s: ReturnType<typeof schaetzeFps>): s is Schaetzung => s.art !== 'keine'

  test.each(faelle)('$spiel $aufloesung $grafik: immer ein echter Bereich', (fall) => {
    for (const karte of karten) for (const cpu of prozessoren) {
      const s = echt(fall, karte, cpu)
      if (!bekannt(s)) continue
      expect(s.von).toBeGreaterThan(0)
      expect(s.bis).toBeGreaterThan(s.von)
      expect(s.richtwert).toBeGreaterThanOrEqual(s.von)
      expect(s.richtwert).toBeLessThanOrEqual(s.bis)
    }
  })

  // „Stärker“ heißt: in jedem Messwert mindestens gleich gut. Nur nach dem Schnitt zu ordnen wäre falsch,
  // weil sich Karten je nach Auflösung und Prozessoren je nach Spiel überholen.
  test.each(faelle)('$spiel $aufloesung $grafik: stärkere Teile sind nie langsamer', (fall) => {
    const verkaufte = fpsTabellen.karten.filter((k) => katalog.some((p) => p.kategorie === 'grafikkarte' && p.daten.chip === k.chip))
    const pruefe = <T extends { chip: string }>(teile: T[], staerker: (a: T, b: T) => boolean, schaetze: (t: T) => ReturnType<typeof echt>) => {
      const zuLangsam = teile.flatMap((a) => teile.flatMap((b) => {
        if (a === b || !staerker(a, b)) return []
        const [x, y] = [schaetze(a), schaetze(b)]
        return bekannt(x) && bekannt(y) && x.richtwert < y.richtwert ? [`${a.chip} ${x.richtwert} < ${b.chip} ${y.richtwert}`] : []
      }))
      expect(zuLangsam).toEqual([])
    }
    pruefe(verkaufte, (a, b) => AUFLOESUNGEN.every((r) => a[r] >= b[r]), (k) => echt(fall, k.chip, 'ryzen-7-7800x3d'))
    // Aus verschiedenen Tests umgerechnete Prozessoren lassen sich nicht so streng ordnen.
    pruefe(fpsTabellen.prozessoren.filter((p) => !p.vergleich), (a, b) => a.index >= b.index && SPIELE.every((s) => (a.grenzen[s] ?? Infinity) >= (b.grenzen[s] ?? 0)),
      (p) => echt(fall, 'rtx-5070', p.chip))
  })

  test('jede Grafikkarte im Katalog hat einen Leistungsindex', () => {
    const fehlend = katalog.filter((p) => p.kategorie === 'grafikkarte' && !karten.includes(p.daten.chip ?? ''))
    expect(fehlend).toEqual([])
  })

  test('Minecraft hat keinen Messwert und deshalb keine Schätzung', () => {
    expect(echt({ spiel: 'minecraft', aufloesung: 'fhd', grafik: 'mittel' }, 'rtx-5060', 'ryzen-5-9600x')).toEqual({ art: 'keine', grund: 'spiel' })
  })
})
