import { describe, expect, test } from 'vitest'
import { pruefe, regelnZu, schaetzeLast, type Regel, type Teil } from '../src/logik/kompatibilitaet'
import { teil } from './hilfen'

const ergebnis = (regel: Regel, ...teile: Teil[]) => pruefe(teile).find((p) => p.regel === regel)?.ergebnis
const erklaerung = (regel: Regel, ...teile: Teil[]) => pruefe(teile).find((p) => p.regel === regel)?.erklaerung

type Fall = [string, string | undefined, Teil[]]
const faelle: Record<Regel, Fall[]> = {
  sockel: [
    ['gleicher Sockel', 'ok', [teil('cpu', { sockel: 'AM5' }), teil('mainboard', { sockel: 'AM5' })]],
    ['verschiedene Sockel', 'fehler', [teil('cpu', { sockel: 'AM5' }), teil('mainboard', { sockel: 'AM4' })]],
    ['Sockel unbekannt', 'nicht-pruefbar', [teil('cpu', { sockel: 'AM5' }), teil('mainboard')]],
    ['kein Mainboard dabei', undefined, [teil('cpu', { sockel: 'AM5' })]],
  ],
  'ram-typ': [
    ['Board und RAM DDR5', 'ok', [teil('mainboard', { ramTyp: 'DDR5' }), teil('ram', { typ: 'DDR5' })]],
    ['DDR4 in DDR5-Board', 'fehler', [teil('mainboard', { ramTyp: 'DDR5' }), teil('ram', { typ: 'DDR4' })]],
    ['ein zweites Kit passt nicht', 'fehler', [teil('mainboard', { ramTyp: 'DDR5' }), teil('ram', { typ: 'DDR5' }), teil('ram', { typ: 'DDR4' })]],
    ['CPU kann den RAM-Typ des Boards nicht', 'fehler', [teil('mainboard', { ramTyp: 'DDR4' }), teil('ram', { typ: 'DDR4' }), teil('cpu', { ramTypen: ['DDR5'] })]],
    ['RAM-Typ unbekannt', 'nicht-pruefbar', [teil('mainboard', { ramTyp: 'DDR5' }), teil('ram')]],
  ],
  'ram-plaetze': [
    ['2 Riegel, 2 Plätze', 'ok', [teil('mainboard', { ramPlaetze: 2, ramMaxGb: 64 }), teil('ram', { module: 2, gbGesamt: 32 })]],
    ['4 Riegel, 2 Plätze', 'fehler', [teil('mainboard', { ramPlaetze: 2, ramMaxGb: 64 }), teil('ram', { module: 2, gbGesamt: 32 }, 2)]],
    ['mehr GB als erlaubt', 'fehler', [teil('mainboard', { ramPlaetze: 4, ramMaxGb: 64 }), teil('ram', { module: 2, gbGesamt: 96 })]],
    ['Plätze unbekannt', 'nicht-pruefbar', [teil('mainboard', { ramMaxGb: 64 }), teil('ram', { module: 2, gbGesamt: 32 })]],
  ],
  'mainboard-format': [
    ['µATX im ATX-Gehäuse', 'ok', [teil('mainboard', { format: 'µATX' }), teil('gehaeuse', { mainboardFormat: 'ATX' })]],
    ['ATX im µATX-Gehäuse', 'fehler', [teil('mainboard', { format: 'ATX' }), teil('gehaeuse', { mainboardFormat: 'µATX' })]],
    ['Format unbekannt', 'nicht-pruefbar', [teil('mainboard'), teil('gehaeuse', { mainboardFormat: 'ATX' })]],
  ],
  kartenlaenge: [
    ['genau so lang wie Platz ist', 'ok', [teil('grafikkarte', { laengeMm: 317 }), teil('gehaeuse', { grafikkarteMaxMm: 317 })]],
    ['1 mm zu lang', 'fehler', [teil('grafikkarte', { laengeMm: 318 }), teil('gehaeuse', { grafikkarteMaxMm: 317 })]],
    ['Länge unbekannt', 'nicht-pruefbar', [teil('grafikkarte'), teil('gehaeuse', { grafikkarteMaxMm: 317 })]],
  ],
  kuehlerhoehe: [
    ['passt', 'ok', [teil('kuehler', { hoeheMm: 159 }), teil('gehaeuse', { kuehlerMaxMm: 163 })]],
    ['zu hoch', 'fehler', [teil('kuehler', { hoeheMm: 165 }), teil('gehaeuse', { kuehlerMaxMm: 163 })]],
    ['Höhe unbekannt', 'nicht-pruefbar', [teil('kuehler'), teil('gehaeuse', { kuehlerMaxMm: 163 })]],
  ],
  kuehlung: [
    ['Kühler liegt der CPU bei', 'ok', [teil('cpu', { kuehlerDabei: true })]],
    ['kein Kühler weit und breit', 'fehler', [teil('cpu', { kuehlerDabei: false })]],
    ['unbekannt, ob einer dabei ist', 'nicht-pruefbar', [teil('cpu')]],
    ['Kühler passt auf den Sockel', 'ok', [teil('cpu', { sockel: 'AM5', tdpW: 120 }), teil('kuehler', { sockel: ['AM5'], maxTdpW: 205 })]],
    ['Kühler passt nicht auf den Sockel', 'fehler', [teil('cpu', { sockel: 'AM5', tdpW: 65 }), teil('kuehler', { sockel: ['AM4'], maxTdpW: 205 })]],
    ['Kühler zu schwach', 'warnung', [teil('cpu', { sockel: 'AM5', tdpW: 120 }), teil('kuehler', { sockel: ['AM5'], maxTdpW: 100 })]],
    ['Kühlleistung unbekannt', 'nicht-pruefbar', [teil('cpu', { sockel: 'AM5', tdpW: 120 }), teil('kuehler', { sockel: ['AM5'] })]],
  ],
  netzteil: [
    ['reicht mit Reserve', 'ok', [teil('cpu', { maxW: 100 }), teil('grafikkarte', { verbrauchW: 200, netzteilMinW: 550 }), teil('netzteil', { watt: 550 })]],
    ['reicht, aber ohne Reserve', 'warnung', [teil('cpu', { maxW: 100 }), teil('grafikkarte', { verbrauchW: 200 }), teil('netzteil', { watt: 400 })]],
    ['unter der Empfehlung des Kartenherstellers', 'warnung', [teil('cpu', { maxW: 100 }), teil('grafikkarte', { verbrauchW: 200, netzteilMinW: 750 }), teil('netzteil', { watt: 550 })]],
    ['zu schwach', 'fehler', [teil('cpu', { maxW: 100 }), teil('grafikkarte', { verbrauchW: 300 }), teil('netzteil', { watt: 450 })]],
    ['Verbrauch der Karte unbekannt', 'nicht-pruefbar', [teil('cpu', { maxW: 100 }), teil('grafikkarte'), teil('netzteil', { watt: 550 })]],
    ['schon ohne die unbekannte Karte zu schwach', 'fehler', [teil('cpu', { maxW: 300 }), teil('grafikkarte'), teil('netzteil', { watt: 350 })]],
    ['Leistung des Netzteils unbekannt', 'nicht-pruefbar', [teil('cpu', { maxW: 100 }), teil('netzteil')]],
  ],
  'netzteil-platz': [
    ['passt', 'ok', [teil('netzteil', { format: 'ATX', laengeMm: 150 }), teil('gehaeuse', { netzteilFormat: 'ATX', netzteilMaxMm: 180 })]],
    ['zu lang', 'fehler', [teil('netzteil', { format: 'ATX', laengeMm: 190 }), teil('gehaeuse', { netzteilFormat: 'ATX', netzteilMaxMm: 180 })]],
    ['ATX im SFX-Gehäuse', 'fehler', [teil('netzteil', { format: 'ATX' }), teil('gehaeuse', { netzteilFormat: 'SFX' })]],
    ['Länge unbekannt', 'nicht-pruefbar', [teil('netzteil', { format: 'ATX' }), teil('gehaeuse', { netzteilFormat: 'ATX', netzteilMaxMm: 180 })]],
  ],
  m2: [
    ['2 SSDs, 2 Plätze', 'ok', [teil('mainboard', { m2Plaetze: 2 }), teil('ssd', { anschluss: 'm2-pcie' }, 2)]],
    ['3 SSDs, 2 Plätze', 'fehler', [teil('mainboard', { m2Plaetze: 2 }), teil('ssd', { anschluss: 'm2-pcie' }, 2), teil('ssd', { anschluss: 'm2-sata' })]],
    ['SATA-SSD braucht keinen Platz', 'ok', [teil('mainboard', { m2Plaetze: 1 }), teil('ssd', { anschluss: 'm2-pcie' }), teil('ssd', { anschluss: 'sata' })]],
    ['Anschluss unbekannt', 'nicht-pruefbar', [teil('mainboard', { m2Plaetze: 1 }), teil('ssd')]],
  ],
  monitoranschluss: [
    ['HDMI auf beiden Seiten', 'ok', [teil('grafikkarte', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] })]],
    ['zwei Monitore teilen sich die Ausgänge richtig auf', 'ok', [
      teil('grafikkarte', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 1 }] }),
      teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 1 }] }),
      teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }),
    ]],
    ['drei Monitore, zwei Ausgänge', 'fehler', [
      teil('grafikkarte', { anschluesse: [{ typ: 'hdmi', anzahl: 2 }] }),
      teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }, 3),
    ]],
    ['kein gemeinsamer Anschluss', 'warnung', [teil('grafikkarte', { anschluesse: [{ typ: 'displayport', anzahl: 3 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] })]],
    ['ohne Grafikkarte zählen die Ausgänge am Mainboard', 'fehler', [
      teil('cpu', { grafik: true }),
      teil('mainboard', { bildAusgaenge: [{ typ: 'hdmi', anzahl: 1 }] }),
      teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }, 2),
    ]],
    ['Anschlüsse unbekannt', 'nicht-pruefbar', [teil('grafikkarte'), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] })]],
  ],
  bildausgabe: [
    ['CPU mit Grafikeinheit', 'ok', [teil('cpu', { grafik: true })]],
    ['weder Grafikkarte noch Grafikeinheit', 'fehler', [teil('cpu', { grafik: false })]],
    ['unbekannt', 'nicht-pruefbar', [teil('cpu')]],
    ['mit Grafikkarte kein Thema', undefined, [teil('cpu', { grafik: false }), teil('grafikkarte')]],
  ],
  festplatten: [
    ['2 Platten im NAS mit 2 Schächten', 'ok', [teil('nas', { schaechte: 2 }), teil('festplatte', {}, 2)]],
    ['3 Platten im NAS mit 2 Schächten', 'fehler', [teil('nas', { schaechte: 2 }), teil('festplatte', {}, 3)]],
    ['Schächte unbekannt', 'nicht-pruefbar', [teil('nas'), teil('festplatte')]],
    ['im PC: Gehäuse und Mainboard haben Platz', 'ok', [teil('gehaeuse', { festplattenPlaetze: 2 }), teil('mainboard', { sataPlaetze: 4 }), teil('festplatte', {}, 2)]],
    ['im PC: Gehäuse zu klein', 'fehler', [teil('gehaeuse', { festplattenPlaetze: 1 }), teil('mainboard', { sataPlaetze: 4 }), teil('festplatte', {}, 2)]],
    ['im PC: Eine SATA-SSD belegt den letzten Anschluss', 'fehler', [
      teil('gehaeuse', { festplattenPlaetze: 2 }), teil('mainboard', { sataPlaetze: 2 }), teil('festplatte', {}, 2), teil('ssd', { anschluss: 'sata' }),
    ]],
    ['was nicht ins NAS passt, kann in den PC', 'ok', [
      teil('nas', { schaechte: 2 }), teil('gehaeuse', { festplattenPlaetze: 2 }), teil('mainboard', { sataPlaetze: 4 }), teil('festplatte', {}, 4),
    ]],
    ['Platz im Gehäuse unbekannt', 'nicht-pruefbar', [teil('gehaeuse'), teil('mainboard', { sataPlaetze: 4 }), teil('festplatte')]],
    ['weder NAS noch PC', undefined, [teil('festplatte')]],
  ],
  'taschen-groesse': [
    ['14 Zoll in einer Tasche für 15,6', 'ok', [teil('laptop', { zoll: 14 }), teil('tasche', { maxZoll: 15.6 })]],
    ['16 Zoll in einer Tasche für 15,6', 'warnung', [teil('laptop', { zoll: 16 }), teil('tasche', { maxZoll: 15.6 })]],
    ['Größe der Tasche unbekannt', 'nicht-pruefbar', [teil('laptop', { zoll: 14 }), teil('tasche')]],
    ['kein Laptop dabei', undefined, [teil('tasche', { maxZoll: 14 })]],
  ],
  'laptop-monitor': [
    ['HDMI auf beiden Seiten', 'ok', [teil('laptop', { bildAusgaenge: [{ typ: 'hdmi', anzahl: 1 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] })]],
    ['nur USB-C am Laptop', 'warnung', [teil('laptop', { bildAusgaenge: [{ typ: 'usb-c', anzahl: 2 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] })]],
    ['mehr Monitore als Ausgänge', 'warnung', [teil('laptop', { bildAusgaenge: [{ typ: 'hdmi', anzahl: 1 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }, 2)]],
    ['mit Dockingstation', 'ok', [
      teil('laptop', { bildAusgaenge: [{ typ: 'usb-c', anzahl: 1 }] }), teil('monitor', { anschluesse: [{ typ: 'hdmi', anzahl: 1 }] }, 2), teil('zubehoer', { art: 'dockingstation' }),
    ]],
    ['steht auch ein PC da, hängen die Monitore an ihm', undefined, [teil('laptop'), teil('monitor'), teil('mainboard')]],
    ['Ausgänge unbekannt', 'nicht-pruefbar', [teil('laptop'), teil('monitor')]],
  ],
  tischbreite: [
    ['ein Monitor auf 120 cm', 'ok', [teil('tisch', { breiteCm: 120 }), teil('monitor', { zoll: 27 })]],
    ['drei Monitore auf 120 cm', 'warnung', [teil('tisch', { breiteCm: 120 }), teil('monitor', { zoll: 27 }, 3)]],
    ['Monitorgröße unbekannt', 'nicht-pruefbar', [teil('tisch', { breiteCm: 120 }), teil('monitor')]],
  ],
  monitorarm: [
    ['trägt den Monitor', 'ok', [teil('zubehoer', { art: 'monitorarm', maxZoll: 32 }), teil('monitor', { zoll: 27 })]],
    ['Monitor zu groß', 'warnung', [teil('zubehoer', { art: 'monitorarm', maxZoll: 32 }), teil('monitor', { zoll: 34 })]],
    ['ein passender Monitor genügt', 'ok', [teil('zubehoer', { art: 'monitorarm', maxZoll: 32 }), teil('monitor', { zoll: 34 }), teil('monitor', { zoll: 24 })]],
    ['ein Mauspad ist kein Arm', undefined, [teil('zubehoer', { art: 'mauspad' }), teil('monitor', { zoll: 27 })]],
  ],
}

for (const [regel, liste] of Object.entries(faelle) as [Regel, Fall[]][]) {
  describe(regel, () => {
    test.each(liste)('%s → %s', (_name, erwartet, teile) => {
      expect(ergebnis(regel, ...teile)).toBe(erwartet)
    })
  })
}

test('ohne Teile gibt es nichts zu prüfen', () => {
  expect(pruefe([])).toEqual([])
})

test('jede Prüfung wird in einem ganzen Satz erklärt', () => {
  for (const teile of Object.values(faelle).flat().map((f) => f[2])) {
    for (const p of pruefe(teile)) expect(p.erklaerung).toMatch(/^[A-ZÄÖÜ0-9].{20,}[.!]$/)
  }
})

test('was nicht prüfbar ist, steht in einem kurzen Satz da, der auch für vorhandene Teile stimmt', () => {
  expect(erklaerung('sockel', teil('cpu', { sockel: 'AM5' }), teil('mainboard'))).toBe('Nicht prüfbar: der Sockel des Mainboards ist nicht bekannt.')
})

test('die Erklärung nennt die Zahlen, um die es geht', () => {
  const satz = erklaerung('kartenlaenge', teil('grafikkarte', { laengeMm: 325 }), teil('gehaeuse', { grafikkarteMaxMm: 317 }))
  expect(satz).toContain('325 mm')
  expect(satz).toContain('317 mm')
})

test('Einzahl und Mehrzahl stimmen', () => {
  const platten = (n: number, g: number, sata: number) =>
    erklaerung('festplatten', teil('gehaeuse', { festplattenPlaetze: g }), teil('mainboard', { sataPlaetze: sata }), teil('festplatte', {}, n))
  expect(platten(1, 1, 1)).toBe('Für 1 Festplatte ist Platz: Das Gehäuse hat 1 Einbauplatz, am Mainboard ist 1 SATA-Anschluss frei.')
  expect(platten(2, 1, 4)).toBe('Geplant sind 2 Festplatten, das Gehäuse hat aber nur 1 Einbauplatz.')
  expect(platten(2, 0, 4)).toBe('Geplant sind 2 Festplatten, das Gehäuse hat aber keinen Einbauplatz.')
  expect(platten(2, 2, 1)).toBe('Geplant sind 2 Festplatten, am Mainboard ist aber nur 1 SATA-Anschluss frei.')
  expect(platten(1, 2, 0)).toBe('Geplant ist 1 Festplatte, am Mainboard ist aber kein SATA-Anschluss frei.')
  expect(erklaerung('festplatten', teil('nas', { schaechte: 1 }), teil('festplatte', {}, 2))).toBe('Geplant sind 2 Festplatten, das NAS hat aber nur 1 Einschub.')
})

test('die Last rechnet mit dem Höchstwert der CPU, sonst mit TDP mal 1,35', () => {
  expect(schaetzeLast([teil('cpu', { tdpW: 60, maxW: 110 })])).toEqual({ watt: 110 + 75, vollstaendig: true })
  expect(schaetzeLast([teil('cpu', { tdpW: 120 }), teil('grafikkarte', { verbrauchW: 304 })])).toEqual({ watt: 162 + 304 + 75, vollstaendig: true })
  expect(schaetzeLast([teil('cpu', { tdpW: 120 }), teil('grafikkarte')])).toEqual({ watt: 162 + 75, vollstaendig: false })
})

test('auf Wunsch nur die Regeln, die eine Kategorie betreffen', () => {
  const teile = [teil('cpu', { sockel: 'AM5', grafik: true }), teil('mainboard', { sockel: 'AM4', format: 'ATX' }), teil('gehaeuse', { mainboardFormat: 'ITX' })]
  expect(pruefe(teile, regelnZu(['gehaeuse'])).map((p) => p.regel)).toEqual(['mainboard-format'])
  expect(pruefe(teile, regelnZu(['gehaeuse']))).toEqual(pruefe(teile).filter((p) => p.betrifft.includes('gehaeuse')))
  expect(regelnZu(['maus'])).toEqual([])
})
