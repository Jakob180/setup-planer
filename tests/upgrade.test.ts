import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { alsAntworten, leererEntwurf, waehleZwecke, type Entwurf } from '../src/logik/assistent'
import { leeresSetup, setze, setzeGaming } from '../src/logik/bauen'
import { bewerte, type Welt } from '../src/logik/empfehlung'
import { PUNKTE_PRO_100_EURO } from '../src/logik/empfehlung/punkte'
import { ZWECKE, leeresProdukt, type Antworten, type DatenVon, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'
import { entwurfFuer, findeUpgrades, upgradeAlsPlan, type Upgrade } from '../src/logik/upgrade'
import { gamingAntworten, officeAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const eigen = <K extends Kategorie>(kategorie: K, daten: Partial<DatenVon<K>>, name = `Mein ${kategorie}`) => leeresProdukt(kategorie, name, daten)

/** Ein älterer Spiele-PC mit AM4 und DDR4, wie er bei vielen steht. Alle Angaben sind bekannt. */
const teile = {
  cpu: eigen('cpu', { chip: 'ryzen-5-5600', sockel: 'AM4', ramTypen: ['DDR4'], tdpW: 65, kerne: 6, grafik: false, kuehlerDabei: true }),
  mainboard: eigen('mainboard', { sockel: 'AM4', ramTyp: 'DDR4', ramPlaetze: 4, ramMaxGb: 128, format: 'µATX', m2Plaetze: 2, sataPlaetze: 4, wlan: true, bildAusgaenge: [{ typ: 'hdmi', anzahl: 1 }] }),
  ram: eigen('ram', { typ: 'DDR4', module: 2, gbProModul: 8, gbGesamt: 16, mts: 3200 }),
  grafikkarte: eigen('grafikkarte', { chip: 'rtx-3050-6gb', vramGb: 6, laengeMm: 170, verbrauchW: 70, netzteilMinW: 300, anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 1 }] }),
  ssd: eigen('ssd', { anschluss: 'm2-pcie', gb: 1000 }),
  netzteil: eigen('netzteil', { watt: 400, format: 'ATX', laengeMm: 140 }),
  gehaeuse: eigen('gehaeuse', { mainboardFormat: 'ATX', grafikkarteMaxMm: 340, kuehlerMaxMm: 165, netzteilFormat: 'ATX', netzteilMaxMm: 180, volumenL: 45 }),
  monitor: eigen('monitor', { zoll: 24, aufloesung: 'fhd', hz: 144, hoehenverstellbar: true, anschluesse: [{ typ: 'hdmi', anzahl: 1 }, { typ: 'displayport', anzahl: 1 }] }),
}
type Name = keyof typeof teile

function bestand(anders: Partial<Record<Name, Produkt | null>> = {}, dazu: (Produkt | [Produkt, number])[] = []): Setup {
  const liste = [...Object.values({ ...teile, ...anders }).filter((p) => p !== null), ...dazu]
  return liste.reduce<Setup>((s, x) => {
    const [produkt, menge] = Array.isArray(x) ? x : [x, 1]
    return setze(s, { kategorie: produkt.kategorie, teil: { art: 'eigen', produkt }, status: 'habe', menge }, welt)
  }, leeresSetup('bestand', 'Jetziges Setup'))
}

const spielen = (g: Partial<NonNullable<Antworten['gaming']>> = {}): Antworten => ({
  ...gamingAntworten, gaming: { spiele: ['cyberpunk'], aufloesung: 'fhd', zielFps: 100, grafik: 'hoch', ...g },
})
const ki: Antworten = { ...gamingAntworten, zwecke: ['programmieren'], gaming: null, programmieren: { arten: ['ki'], monitore: 1, stundenProTag: 8 } }
const apps: Antworten = { ...ki, programmieren: { arten: ['apps'], monitore: 1, stundenProTag: 4 } }
const video: Antworten = { ...gamingAntworten, zwecke: ['video'], gaming: null, video: { arten: ['video-4k'] } }

const finde = (s: Setup, a: Antworten, hoechstens?: number) => findeUpgrades(s, a, welt, hoechstens)
const upgrade = (s: Setup, a: Antworten, id: string): Upgrade | undefined => finde(s, a).upgrades.find((u) => u.id === id)
const kategorien = (u: Upgrade | undefined) => u?.teile.map((t) => t.kategorie)

describe('Grafikkarte', () => {
  const u = upgrade(bestand(), spielen(), 'grafikkarte')!

  test('eine schnellere bringt mehr FPS, und beide Bereiche stehen da', () => {
    expect(u.nutzen[0]).toMatch(/^Cyberpunk 2077: geschätzt \d+ bis \d+ FPS statt \d+ bis \d+\.$/)
    expect(u.punkte).toBeGreaterThan(0)
  })

  test('reicht das Netzteil nicht, gehört ein neues samt Preis und Grund dazu', () => {
    expect(kategorien(u)).toEqual(['grafikkarte', 'netzteil'])
    expect(u.preisCent).toBe(u.teile.reduce((s, t) => s + t.produkt.preis!.cent * t.menge, 0))
    expect(u.teile[0]!.grund).toBeNull()
    expect(u.teile[1]!.grund).toContain('Netzteil')
  })

  test('reicht das Netzteil, bleibt es', () => {
    const stark = bestand({ netzteil: eigen('netzteil', { watt: 1000, format: 'ATX', laengeMm: 160 }) })
    expect(kategorien(upgrade(stark, spielen(), 'grafikkarte'))).toEqual(['grafikkarte'])
  })

  test('fehlt sie ganz, obwohl man spielt, steht sie als Erstes da', () => {
    const [erstes] = finde(bestand({ grafikkarte: null }), spielen()).upgrades
    expect(erstes).toMatchObject({ id: 'grafikkarte', noetig: true })
    expect(erstes!.teile[0]!.ersetzt).toEqual([])
  })

  test('zu einer Karte ohne Messwerte gibt es keinen Vorschlag, sondern den Satz, was fehlt', () => {
    const alt = bestand({ grafikkarte: eigen('grafikkarte', { vramGb: 6 }, 'GeForce GTX 1060') })
    expect(upgrade(alt, spielen(), 'grafikkarte')).toBeUndefined()
    expect(finde(alt, spielen()).luecken).toContainEqual({ kategorie: 'grafikkarte', name: 'GeForce GTX 1060', felder: ['chip'] })
  })

  test('ist der Prozessor unbekannt, gibt es ebenfalls keine Zahl', () => {
    const alt = bestand({ cpu: eigen('cpu', { ...teile.cpu.daten, chip: null }, 'Core i5-6500') })
    expect(upgrade(alt, spielen(), 'grafikkarte')).toBeUndefined()
    expect(finde(alt, spielen()).luecken.map((l) => l.name)).toContain('Core i5-6500')
  })

  test('für KI-Modelle muss es eine von NVIDIA sein, auch wenn die alte genug Speicher hat', () => {
    const amd = bestand({ grafikkarte: eigen('grafikkarte', { ...teile.grafikkarte.daten, chip: 'rx-6800-xt', vramGb: 16 }) })
    const neu = upgrade(amd, ki, 'grafikkarte')!
    expect(neu.noetig).toBe(true)
    expect(neu.teile[0]!.produkt.daten).toMatchObject({ chip: expect.stringMatching(/^rtx/) as string })
  })

  test('ohne eigene Grafikeinheit im Prozessor braucht auch das Büro eine, und zwar die billigste', () => {
    const [erstes] = finde(bestand({ grafikkarte: null }), officeAntworten).upgrades
    expect(erstes).toMatchObject({ id: 'grafikkarte', noetig: true })
    expect(erstes!.nutzen.join(' ')).toMatch(/keine eigene Grafikeinheit/)
    const billigste = Math.min(...katalog.filter((p) => p.kategorie === 'grafikkarte' && p.preis).map((p) => p.preis!.cent))
    expect(erstes!.teile[0]!.produkt.preis!.cent).toBe(billigste)
  })

  test('im Büro bringt eine neue Karte nichts und wird nicht vorgeschlagen', () => {
    expect(upgrade(bestand(), officeAntworten, 'grafikkarte')).toBeUndefined()
  })
})

describe('Prozessor', () => {
  test('passt der neue nicht auf das alte Mainboard, kommen Mainboard und Speicher mit', () => {
    const vier = bestand({ cpu: eigen('cpu', { ...teile.cpu.daten, chip: null, sockel: 'LGA1151', kerne: 4 }), mainboard: eigen('mainboard', { ...teile.mainboard.daten, sockel: 'LGA1151' }) })
    const u = upgrade(vier, apps, 'cpu')!
    expect(u.teile.slice(0, 3).map((t) => t.kategorie)).toEqual(['cpu', 'mainboard', 'ram'])
    expect(u.teile[1]!.grund).toBeTruthy()
    expect(u.noetig).toBe(true)
  })

  const am5 = bestand({
    cpu: eigen('cpu', { ...teile.cpu.daten, chip: 'ryzen-5-7600x', sockel: 'AM5', ramTypen: ['DDR5'], grafik: true, kuehlerDabei: false }),
    mainboard: eigen('mainboard', { ...teile.mainboard.daten, sockel: 'AM5', ramTyp: 'DDR5' }),
    ram: eigen('ram', { ...teile.ram.daten, typ: 'DDR5', gbGesamt: 32 }),
    netzteil: eigen('netzteil', { watt: 1000, format: 'ATX', laengeMm: 160 }),
  }, [eigen('kuehler', { sockel: ['AM5'], hoeheMm: 150, maxTdpW: 250 })])

  test('passt er, bleiben Mainboard und Speicher', () => {
    const nurAmd = { ...welt, katalog: katalog.filter((p) => p.kategorie !== 'cpu' || p.daten.sockel === 'AM5') }
    expect(kategorien(findeUpgrades(am5, video, nurAmd).upgrades.find((u) => u.id === 'cpu'))).toEqual(['cpu'])
  })

  test('ist ein anderer samt Mainboard günstiger, bleibt wenigstens der Speicher, der noch passt', () => {
    const u = upgrade(am5, video, 'cpu')!
    expect(kategorien(u)).toContain('mainboard')
    expect(kategorien(u)).not.toContain('ram')
    expect(u.preisCent).toBeLessThan(katalog.find((p) => p.id === 'amd-ryzen-9-9900x')!.preis!.cent)
  })

  test('ist der Sockel des Mainboards unbekannt, verlassen wir uns nicht darauf', () => {
    const unklar = bestand({ cpu: eigen('cpu', { ...teile.cpu.daten, kerne: 4 }), mainboard: eigen('mainboard', { ...teile.mainboard.daten, sockel: null }) })
    expect(kategorien(upgrade(unklar, apps, 'cpu'))).toContain('mainboard')
  })
})

describe('Arbeitsspeicher und SSD', () => {
  test('sind Plätze frei, kommt ein zweites Kit dazu, statt das alte wegzuwerfen', () => {
    const wenig = bestand({ ram: eigen('ram', { ...teile.ram.daten, gbProModul: 4, gbGesamt: 8 }) })
    const u = upgrade(wenig, apps, 'ram')!
    expect(u.teile[0]!.ersetzt).toEqual([])
    expect(u.nutzen[0]).toMatch(/^\d+ statt 8 GB Arbeitsspeicher\.$/)
    expect(u.noetig).toBe(true)
  })

  test('sind alle Plätze belegt, wird getauscht', () => {
    const voll = bestand({
      ram: eigen('ram', { ...teile.ram.daten, gbProModul: 4, gbGesamt: 8 }),
      mainboard: eigen('mainboard', { ...teile.mainboard.daten, ramPlaetze: 2 }),
    })
    const u = upgrade(voll, apps, 'ram')!
    expect(u.teile[0]!.ersetzt).toEqual(['ram'])
    expect(u.nutzen[0]).toMatch(/^(16|32|64) statt 8 GB/)
  })

  test('mehrere Riegel zählen zusammen', () => {
    const acht = eigen('ram', { ...teile.ram.daten, module: 1, gbProModul: 16, gbGesamt: 16 })
    expect(upgrade(bestand({ ram: null }, [[acht, 2]]), apps, 'ram')).toBeUndefined()
  })

  test('eine zweite SSD kommt dazu, solange ein Platz frei ist, sonst wird getauscht', () => {
    const klein = eigen('ssd', { anschluss: 'm2-pcie', gb: 250 })
    expect(upgrade(bestand({ ssd: klein }), video, 'ssd')!.teile[0]!.ersetzt).toEqual([])
    const einPlatz = eigen('mainboard', { ...teile.mainboard.daten, m2Plaetze: 1 })
    expect(upgrade(bestand({ ssd: klein, mainboard: einPlatz }), video, 'ssd')!.teile[0]!.ersetzt).toEqual(['ssd'])
  })

  test('kommt mit dem neuen Prozessor ohnehin anderer Speicher, warnen wir vor dem doppelten Kauf', () => {
    const vier = bestand({
      cpu: eigen('cpu', { ...teile.cpu.daten, chip: null, sockel: 'LGA1151', kerne: 4 }), mainboard: eigen('mainboard', { ...teile.mainboard.daten, sockel: 'LGA1151' }),
      ram: eigen('ram', { ...teile.ram.daten, gbProModul: 4, gbGesamt: 8 }),
    })
    expect(kategorien(upgrade(vier, apps, 'cpu'))).toContain('ram')
    expect(upgrade(vier, apps, 'ram')!.hinweise.join(' ')).toMatch(/neuen Prozessor/)
    expect(upgrade(bestand({ ram: eigen('ram', { ...teile.ram.daten, gbProModul: 4, gbGesamt: 8 }) }), apps, 'ram')!.hinweise.join(' ')).not.toMatch(/neuen Prozessor/)
  })

  test('fehlt die Größe, sagen wir das, statt zu raten', () => {
    const unklar = bestand({ ram: eigen('ram', { typ: 'DDR4', module: 2 }, 'Irgendein RAM') })
    expect(upgrade(unklar, video, 'ram')).toBeUndefined()
    expect(finde(unklar, video).luecken).toContainEqual({ kategorie: 'ram', name: 'Irgendein RAM', felder: ['gbGesamt'] })
  })
})

describe('Monitor', () => {
  const langsam = eigen('monitor', { ...teile.monitor.daten, hz: 60 })

  // Counter-Strike läuft auch auf der alten Karte schnell, Cyberpunk nicht.
  const shooter = spielen({ spiele: ['cs2'], zielFps: 144, grafik: 'niedrig' })

  test('schafft der PC die Bilder gar nicht, bringt ein schneller Monitor nichts', () => {
    expect(upgrade(bestand({ monitor: langsam }), spielen({ zielFps: 144 }), 'monitor')).toBeUndefined()
    expect(upgrade(bestand({ monitor: langsam }), spielen({ zielFps: 144 }), 'grafikkarte')).toBeDefined()
  })

  test('umgekehrt sagt die Grafikkarte dazu, dass der Monitor nicht mitkommt', () => {
    const satz = /Monitor zeigt höchstens 60 Bilder/
    expect(upgrade(bestand({ monitor: langsam }), spielen({ zielFps: 144 }), 'grafikkarte')!.hinweise.join(' ')).toMatch(satz)
    expect(upgrade(bestand({ monitor: eigen('monitor', { ...langsam.daten, hz: 360 }) }), spielen({ zielFps: 144 }), 'grafikkarte')!.hinweise.join(' ')).not.toMatch(satz)
  })

  test('wissen wir nicht, was der PC schafft, steht das dabei', () => {
    const unklar = bestand({ monitor: langsam, grafikkarte: eigen('grafikkarte', { vramGb: 6 }, 'GeForce GTX 1060') })
    expect(upgrade(unklar, shooter, 'monitor')!.hinweise.join(' ')).toMatch(/so viele FPS schafft/)
    expect(upgrade(bestand({ monitor: langsam }), shooter, 'monitor')!.hinweise).toEqual([])
  })

  test('mit 60 Hz sieht man 144 FPS nicht', () => {
    const u = upgrade(bestand({ monitor: langsam }), shooter, 'monitor')!
    expect(u.nutzen[0]).toMatch(/^\d+ statt 60 Hz/)
    expect(u.teile).toHaveLength(1)
  })

  test('von zwei gleichen wird nur der getauscht, auf dem man spielt', () => {
    const zwei = bestand({ monitor: null }, [[langsam, 2]])
    const u = upgrade(zwei, shooter, 'monitor')!
    expect(u.teile[0]!.menge).toBe(1)
    // Der zweite steht nur daneben, also bringt der Tausch genau so viel wie bei einem einzigen.
    const einer = upgrade(bestand({ monitor: langsam }), shooter, 'monitor')!
    expect([u.teile[0]!.produkt.id, u.punkte]).toEqual([einer.teile[0]!.produkt.id, einer.punkte])
    const plan = upgradeAlsPlan(zwei, u, welt)
    expect(plan.positionen.filter((p) => p.kategorie === 'monitor').map((p) => [p.status, p.menge])).toEqual(expect.arrayContaining([['habe', 1], ['will', 1]]))
  })

  test('mehr Hertz gelten nur als Gewinn, wenn man sie braucht', () => {
    const u = upgrade(bestand(), ki, 'monitor')!
    expect(u.teile[0]!.produkt.daten).toMatchObject({ hz: expect.toSatisfy((hz: number) => hz > 144) as number })
    expect(u.nutzen.join(' ')).toMatch(/WQHD statt Full HD/)
    expect(u.nutzen.join(' ')).not.toMatch(/Hz/)
  })

  test('hat der neue weniger Bildpunkte, steht das als Hinweis da und nicht als Gewinn', () => {
    const scharf = bestand({ monitor: eigen('monitor', { ...langsam.daten, aufloesung: 'uhd' }) })
    const u = upgrade(scharf, shooter, 'monitor')!
    expect(u.nutzen.join(' ')).not.toMatch(/4K/)
    expect(u.hinweise.join(' ')).toMatch(/Full HD.*4K/)
  })

  test('wer zwei will und einen hat, bekommt einen dazu', () => {
    const u = upgrade(bestand(), { ...officeAntworten, office: { ...officeAntworten.office!, monitore: 2 } }, 'monitor-dazu')!
    expect(u.teile[0]!.ersetzt).toEqual([])
  })
})

describe('Laptop', () => {
  const laptop = (daten: Partial<DatenVon<'laptop'>> = {}) => [
    eigen('laptop', { zoll: 15.6, kerne: 4, ramGb: 8, ssdGb: 256, vramGb: 0, gewichtG: 2000, akkuWh: 40, system: 'windows', ...daten }, 'Alter Laptop'),
  ].reduce((s, produkt) => setze(s, { kategorie: 'laptop', teil: { art: 'eigen', produkt }, status: 'habe' }, welt), leeresSetup('bestand', 'Jetzt'))
  const schule: Antworten = { ...gamingAntworten, zwecke: ['schule'], gaming: null, schule: { faecher: ['medien'], unterwegs: true }, vorlieben: { ...gamingAntworten.vorlieben, geraet: 'laptop' } }

  test('wird als Ganzes getauscht, nicht in Einzelteilen', () => {
    const { upgrades } = finde(laptop(), schule)
    expect(upgrades.map((u) => u.id)).toEqual(['laptop'])
    expect(upgrades[0]!.nutzen.join(' ')).toMatch(/GB Arbeitsspeicher/)
  })

  test('eine zusätzliche SSD macht daraus keinen PC', () => {
    const mitSsd = setze(laptop(), { kategorie: 'ssd', teil: { art: 'eigen', produkt: teile.ssd }, status: 'habe' }, welt)
    expect(finde(mitSsd, schule)).toMatchObject({ upgrades: [{ id: 'laptop' }], luecken: [] })
  })

  test('FPS verspricht dabei niemand', () => {
    const { upgrades } = finde(laptop(), { ...spielen(), vorlieben: schule.vorlieben })
    expect(upgrades.flatMap((u) => u.nutzen).join(' ')).not.toMatch(/FPS/)
  })
})

describe('Reihenfolge und Auswahl', () => {
  const alt = bestand({ monitor: eigen('monitor', { ...teile.monitor.daten, hz: 60, hoehenverstellbar: false }), ram: eigen('ram', { ...teile.ram.daten, gbGesamt: 8 }) })
  const beides = spielen({ spiele: ['cs2', 'cyberpunk'], zielFps: 144 })
  const { upgrades } = finde(alt, beides)
  const jeHundert = (u: Upgrade) => u.punkte / (u.preisCent / 10_000)

  test('zuerst, was fehlt, dann das, was am meisten fürs Geld bringt', () => {
    expect(upgrades.length).toBeGreaterThan(2)
    expect(upgrades.map((u) => u.noetig)).toEqual(upgrades.map((u) => u.noetig).toSorted((a, b) => Number(b) - Number(a)))
    const rest = upgrades.filter((u) => !u.noetig).map(jeHundert)
    expect(rest).toEqual(rest.toSorted((a, b) => b - a))
  })

  test('was kaum etwas bringt, fehlt, genau wie in der Empfehlung', () => {
    for (const u of upgrades.filter((x) => !x.noetig)) expect(jeHundert(u), u.id).toBeGreaterThanOrEqual(PUNKTE_PRO_100_EURO)
  })

  test('mit Preisgrenze kommt nichts Teureres, aber vielleicht etwas Kleineres', () => {
    const grenze = 60_000
    const billig = finde(alt, beides, grenze).upgrades
    expect(billig.length).toBeGreaterThan(0)
    for (const u of billig) expect(u.preisCent).toBeLessThanOrEqual(grenze)
  })

  test('reicht alles, gibt es nichts zu kaufen', () => {
    expect(finde(bestand(), officeAntworten)).toEqual({ upgrades: [], luecken: [] })
  })

  test('fehlt ein wichtiges Teil in der Liste, steht das unter den Lücken', () => {
    expect(finde(bestand({ cpu: null, mainboard: null }), spielen()).luecken).toEqual([
      { kategorie: 'cpu', name: null, felder: [] }, { kategorie: 'mainboard', name: null, felder: [] },
    ])
    const nurMonitor = bestand({ cpu: null, mainboard: null, ram: null, grafikkarte: null, ssd: null, netzteil: null, gehaeuse: null })
    expect(finde(nurMonitor, spielen()).luecken).toEqual([])
  })

  test('ein leeres Setup ergibt nichts', () => {
    expect(finde(leeresSetup('bestand', 'Jetzt'), spielen())).toEqual({ upgrades: [], luecken: [] })
  })
})

describe('nach jedem Upgrade', () => {
  const setups = {
    'älterer PC': bestand(),
    'ohne Grafikkarte': bestand({ grafikkarte: null }),
    'kleines Gehäuse': bestand({ gehaeuse: eigen('gehaeuse', { ...teile.gehaeuse.daten, grafikkarteMaxMm: 200, mainboardFormat: 'µATX' }) }),
    'vieles unbekannt': bestand({ netzteil: eigen('netzteil', {}), gehaeuse: eigen('gehaeuse', {}) }),
    'kein Netzteil eingetragen': bestand({ netzteil: null, gehaeuse: null }),
  }
  const alles: Entwurf = { ...leererEntwurf, zwecke: [...ZWECKE], gaming: { ...leererEntwurf.gaming, spiele: ['cs2', 'fortnite'] } }
  const nur = (zweck: (typeof ZWECKE)[number]) => alsAntworten(entwurfFuer(leeresSetup('bestand', 'Jetzt'), { ...alles, zwecke: [zweck] }))!
  const zwecke = {
    spielen: spielen({ zielFps: 144, aufloesung: 'wqhd' }), ki, apps, video, buero: officeAntworten,
    schule: nur('schule'), streaming: nur('streaming'), server: nur('server'), alles: alsAntworten(entwurfFuer(leeresSetup('bestand', 'Jetzt'), alles))!,
  }

  const fehler = (s: Setup) => bewerte(s, welt).pruefungen.filter((p) => p.ergebnis === 'fehler').map((p) => p.regel)

  test.each(Object.entries(setups).flatMap(([a, s]) => Object.entries(zwecke).map(([b, z]) => [a, b, s, z] as const)))('%s, %s: nichts passt schlechter als vorher, und der Preis stimmt', (_a, _b, setup, antworten) => {
    const vorher = JSON.stringify(setup)
    for (const u of finde(setup, antworten).upgrades) {
      const plan = upgradeAlsPlan(setup, u, welt)
      expect(fehler(plan).filter((r) => !fehler(setup).includes(r)), u.id).toEqual([])
      expect(bewerte(plan, welt).preisCent, u.id).toBe(u.preisCent)
      expect(plan.positionen.filter((p) => p.status === 'will')).toHaveLength(u.teile.length)
      expect(u.nutzen.length, u.id).toBeGreaterThan(0)
    }
    expect(JSON.stringify(setup)).toBe(vorher)
  })

  test('was sich nicht prüfen lässt, steht dabei', () => {
    expect(upgrade(setups['vieles unbekannt'], zwecke.spielen, 'grafikkarte')!.hinweise.join(' ')).toMatch(/Nicht prüfbar/)
    expect(upgrade(setups['kein Netzteil eingetragen'], zwecke.spielen, 'grafikkarte')!.hinweise.join(' ')).toMatch(/Netzteil.*\d+ W/)
  })
})

test('als Plan bleibt alles Alte stehen, nur das Neue wird gekauft', () => {
  const setup = bestand()
  const u = upgrade(setup, spielen(), 'grafikkarte')!
  const plan = upgradeAlsPlan({ ...setup, gaming: spielen().gaming }, u, welt)
  expect(plan.name).toBe('Neue Grafikkarte')
  expect(plan.gaming).toEqual(spielen().gaming)
  expect(plan.positionen).toHaveLength(setup.positionen.length)
  expect(plan.positionen.filter((p) => p.status === 'habe').every((p) => p.id.startsWith('habe-'))).toBe(true)
  expect(plan.positionen.find((p) => p.kategorie === 'grafikkarte')).toMatchObject({ status: 'will', fixiert: true, begruendung: u.nutzen[0] })
})

describe('Fragen dazu', () => {
  const spiele = { ...leererEntwurf.gaming, spiele: ['cs2' as const], zielFps: 240 }

  test('die Spiele beim jetzigen Setup gelten vor denen im Assistenten', () => {
    const e = entwurfFuer(setzeGaming(bestand(), spiele), { ...leererEntwurf, zwecke: ['gaming'], gaming: { ...spiele, spiele: ['gta5'] } })
    expect(alsAntworten(e)!.gaming).toEqual(spiele)
  })

  test('wer dort schon Spiele gewählt hat, muss den Zweck nicht noch einmal sagen', () => {
    expect(entwurfFuer(setzeGaming(bestand(), spiele), leererEntwurf).zwecke).toEqual(['gaming'])
    expect(entwurfFuer(setzeGaming(bestand(), spiele), { ...leererEntwurf, zwecke: ['office'] }).zwecke).toEqual(['office'])
    expect(entwurfFuer(bestand(), leererEntwurf).zwecke).toEqual([])
  })

  test('wer den letzten Zweck abwählt, bekommt ihn nicht gleich wieder vorgesetzt', () => {
    expect(entwurfFuer(setzeGaming(bestand(), spiele), leererEntwurf, false).zwecke).toEqual([])
  })

  test('ein Budget braucht es dafür nicht, und Wünsche für den PC gelten auch, wenn zuletzt ein Laptop geplant wurde', () => {
    const e: Entwurf = { ...leererEntwurf, zwecke: ['office'], umfang: ['tisch'], vorlieben: { ...leererEntwurf.vorlieben, leise: true, wlan: false } }
    const a = alsAntworten(entwurfFuer(bestand(), { ...e, ...waehleZwecke(e, ['office', 'schule']) }))!
    expect(a.vorlieben).toMatchObject({ leise: true, wlan: false })
  })
})
