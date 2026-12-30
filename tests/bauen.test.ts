import { describe, expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import {
  bearbeite, bestandswert, entferne, ersetztes, fehlt, festeFuerPlan, fixiere, geaendert, gleicheAb, leeresSetup, marktplaetze, setze, setzeBudget, setzeGaming, setzeMenge,
  setzePreis, setzePrivat, uebernimm,
} from '../src/logik/bauen'
import { bewerte, empfehle, type Welt } from '../src/logik/empfehlung'
import { leeresProdukt, setupSchema, type Kategorie, type Produkt, type Setup } from '../src/logik/modell'
import { gamingAntworten } from './hilfen'

const welt: Welt = { katalog, fps: fpsTabellen }
const alle = (k: Kategorie) => katalog.filter((p) => p.kategorie === k && p.preis).toSorted((x, y) => x.preis!.cent - y.preis!.cent)
const ausKatalog = (p: Produkt) => ({ kategorie: p.kategorie, teil: { art: 'katalog' as const, produktId: p.id } })
const eigen = (produkt: Produkt) => ({ kategorie: produkt.kategorie, teil: { art: 'eigen' as const, produkt } })
const ids = (s: Setup) => s.positionen.map((p) => p.id)
const position = (s: Setup, id: string) => s.positionen.find((p) => p.id === id)

const leer = leeresSetup('plan', 'Mein Plan')
const empfohlen = (() => {
  const e = empfehle({ ...gamingAntworten, budgetCent: 200000 }, welt)
  if (e.art !== 'ok') throw new Error(e.art)
  return e.setup
})()

describe('Teile setzen', () => {
  test('ein neues Teil bekommt einen eigenen Platz und gilt als selbst gewählt', () => {
    const s = setze(leer, ausKatalog(alle('ssd')[0]!), welt)
    expect(s.positionen).toEqual([{ id: 'ssd', ...ausKatalog(alle('ssd')[0]!), menge: 1, status: 'will', fixiert: true, begruendung: null }])
  })

  test('SSDs, Monitore und Arbeitsspeicher darf es mehrfach geben, alles andere ersetzt das alte', () => {
    const [ssd1, ssd2] = alle('ssd')
    expect(ids(setze(setze(leer, ausKatalog(ssd1!), welt), ausKatalog(ssd2!), welt))).toEqual(['ssd', 'ssd-2'])
    const [karte1, karte2] = alle('grafikkarte')
    const s = setze(setze(leer, ausKatalog(karte1!), welt), ausKatalog(karte2!), welt)
    expect(s.positionen).toMatchObject([{ id: 'grafikkarte', teil: { produktId: karte2!.id } }])
  })

  test('welches Teil ersetzt wird, hängt am Platz, sonst an der Art', () => {
    const s = [alle('grafikkarte')[0]!, alle('ssd')[0]!].reduce((x, p) => setze(x, ausKatalog(p), welt), leer)
    expect(ersetztes(s, 'grafikkarte', undefined)?.id).toBe('grafikkarte')
    expect(ersetztes(s, 'grafikkarte', 'gibt-es-nicht')?.id).toBe('grafikkarte')
    expect(ersetztes(s, 'ssd', undefined)).toBeUndefined()
    expect(ersetztes(s, 'ssd', 'ssd')?.id).toBe('ssd')
    // Der Platz eines ganz anderen Teils zählt nicht.
    expect(ersetztes(s, 'ssd', 'grafikkarte')).toBeUndefined()
    expect(ids(setze(s, { ...ausKatalog(alle('grafikkarte')[1]!), statt: 'gibt-es-nicht' }, welt))).toHaveLength(2)
  })

  test('beim Tauschen bleiben Platz und Menge', () => {
    const [a, b] = alle('monitor')
    const s = setzeMenge(setze(leer, ausKatalog(a!), welt), 'monitor', 2, welt)
    expect(setze(s, { ...ausKatalog(b!), statt: 'monitor' }, welt).positionen).toMatchObject([{ id: 'monitor', menge: 2, teil: { produktId: b!.id } }])
  })

  test('die Reihenfolge ist immer gleich', () => {
    const s = (['maus', 'grafikkarte', 'cpu'] as const).reduce((x, k) => setze(x, ausKatalog(alle(k)[0]!), welt), leer)
    expect(ids(s)).toEqual(['cpu', 'grafikkarte', 'maus'])
  })

  test('bei einem eigenen Teil lässt sich der Preis eintragen und wieder löschen', () => {
    const eigen = setze(leeresSetup('plan', 'Plan'), { kategorie: 'maus', teil: { art: 'eigen', produkt: leeresProdukt('maus', 'Maus') } }, welt)
    const preis = (s: Setup) => (s.positionen[0]!.teil as { produkt: Produkt }).produkt.preis
    const mit = setzePreis(eigen, 'maus', 4990, '2027-01-05', welt)
    expect(preis(mit)).toEqual({ cent: 4990, datum: '2027-01-05', haendler: null, url: null, lieferbar: null })
    expect(preis(setzePreis(mit, 'maus', null, '2027-01-06', welt))).toBeNull()
  })

  test('jedes Ergebnis lässt sich speichern und wieder laden', () => {
    const s = setze(empfohlen, eigen(leeresProdukt('headset', 'Mein Headset')), welt)
    expect(setupSchema.parse(JSON.parse(JSON.stringify(s)))).toEqual(s)
  })
})

describe('Ein empfohlenes Setup umbauen', () => {
  test('nach dem Tausch stimmen die Begründungen der anderen Teile wieder', () => {
    const alt = position(empfohlen, 'netzteil')!.begruendung
    const stark = alle('grafikkarte').at(-1)!
    const s = setze(empfohlen, ausKatalog(stark), welt)
    expect(position(s, 'grafikkarte')).toMatchObject({ fixiert: true, begruendung: null })
    expect(position(s, 'netzteil')!.begruendung).not.toBe(alt)
  })

  test('freigegeben ist ein Teil wieder eine normale Empfehlung mit Begründung', () => {
    const s = fixiere(setze(empfohlen, ausKatalog(alle('grafikkarte')[0]!), welt), 'grafikkarte', false, welt)
    expect(position(s, 'grafikkarte')).toMatchObject({ fixiert: false, begruendung: expect.any(String) })
  })

  test('festlegen ändert nur das Schloss', () => {
    const s = fixiere(empfohlen, 'cpu', true, welt)
    expect(position(s, 'cpu')).toEqual({ ...position(empfohlen, 'cpu'), fixiert: true })
  })

  test('Budget und Spiele gelten auch für die nächste Empfehlung', () => {
    const g = { ...gamingAntworten.gaming!, zielFps: 60 }
    const s = setzeGaming(setzeBudget(empfohlen, 99900), g)
    expect(s).toMatchObject({ budgetCent: 99900, gaming: g, antworten: { budgetCent: 99900, gaming: g } })
  })

  test('Budget und Spiele darf man weglassen, die Antworten bleiben gültig', () => {
    const s = setzeGaming(setzeBudget(empfohlen, null), null)
    expect(s).toMatchObject({ budgetCent: null, gaming: null, antworten: empfohlen.antworten })
    expect(setupSchema.safeParse(s).success).toBe(true)
  })

  test('entfernen und Menge: Preis folgt sofort', () => {
    const preis = (s: Setup) => bewerte(s, welt).preisCent
    const monitor = katalog.find((p) => p.id === (position(empfohlen, 'monitor')!.teil as { produktId: string }).produktId)!.preis!.cent
    expect(preis(entferne(empfohlen, 'monitor', welt))).toBe(preis(empfohlen) - monitor)
    expect(preis(setzeMenge(empfohlen, 'monitor', 3, welt))).toBe(preis(empfohlen) + 2 * monitor)
    expect(position(setzeMenge(empfohlen, 'monitor', 0, welt), 'monitor')?.menge).toBe(1)
  })
})

describe('Jetziges Setup', () => {
  const habe = { status: 'habe' as const }
  const alteCpu = leeresProdukt('cpu', 'Alter i5', { kerne: 4 })
  const bestand = setze(setze(leeresSetup('bestand', 'Jetziges Setup'), { ...eigen(alteCpu), ...habe }, welt), { ...ausKatalog(alle('maus')[0]!), ...habe }, welt)

  test('Teile kosten nichts', () => {
    expect(bewerte(bestand, welt).preisCent).toBe(0)
    expect(bestand.positionen.every((p) => p.status === 'habe')).toBe(true)
  })

  test('der Wert ist die Summe der eigenen Angaben, daneben steht der heutige Neupreis', () => {
    const maus = alle('maus')[0]!.preis!.cent
    expect(bestandswert(bestand, welt)).toEqual({ wertCent: 0, ohneWert: 2, neuCent: maus, neuAnzahl: 1 })
    expect(bestandswert(setzePrivat(bestand, 'cpu', { wertCent: 3500 }), welt)).toEqual({ wertCent: 3500, ohneWert: 1, neuCent: maus, neuAnzahl: 1 })
  })

  test('Angaben berichtigen lässt den eingetragenen Wert stehen, ein anderes Teil löscht ihn', () => {
    const s = setzePrivat(bestand, 'cpu', { wertCent: 3500 })
    const richtig = leeresProdukt('cpu', 'Alter i7', { kerne: 4 })
    expect(position(bearbeite(s, 'cpu', richtig, welt), 'cpu')).toMatchObject({ teil: { produkt: richtig }, privat: { wertCent: 3500 } })
    expect(position(setze(s, { ...eigen(richtig), ...habe, statt: 'cpu' }, welt), 'cpu')!.privat).toBeUndefined()
  })

  test('ein Teil in den Plan übernehmen: es ersetzt das geplante, kostet nichts und nimmt nichts Privates mit', () => {
    const s = uebernimm(empfohlen, position(setzePrivat(bestand, 'cpu', { wertCent: 3500 }), 'cpu')!, welt)
    expect(s.positionen.filter((p) => p.kategorie === 'cpu')).toMatchObject([{ id: 'habe-cpu', status: 'habe', fixiert: true }])
    expect(position(s, 'habe-cpu')).not.toHaveProperty('privat')
    expect(s.antworten!.vorhanden).toEqual([alteCpu])
  })

  test('wird es im Plan wieder getauscht, gehört es nicht mehr zu den vorhandenen', () => {
    const s = setze(uebernimm(empfohlen, position(bestand, 'cpu')!, welt), ausKatalog(alle('cpu')[0]!), welt)
    expect(s.positionen.filter((p) => p.kategorie === 'cpu')).toMatchObject([{ id: 'cpu', status: 'will' }])
    expect(s.antworten!.vorhanden).toEqual([])
  })

  test('der Plan folgt, wenn sich das jetzige Setup ändert', () => {
    const plan = uebernimm(leer, position(bestand, 'cpu')!, welt)
    const richtig = leeresProdukt('cpu', 'Alter i7', { kerne: 4 })
    expect(gleicheAb(plan, bearbeite(bestand, 'cpu', richtig, welt), welt).positionen).toMatchObject([{ id: 'habe-cpu', teil: { produkt: richtig } }])
    expect(gleicheAb(plan, entferne(bestand, 'cpu', welt), welt).positionen).toEqual([])
    expect(gleicheAb(plan, setzePrivat(bestand, 'cpu', { wertCent: 100 }), welt)).toEqual(plan)
  })

  test('Vorgaben für den Assistenten: Angehaktes aus dem Bestand und auf Wunsch die selbst gewählten Teile', () => {
    const plan = [alle('cpu')[0]!, alle('grafikkarte')[0]!].reduce((s, p) => setze(s, ausKatalog(p), welt), empfohlen)
    const vorgaben = (behalten: boolean) => festeFuerPlan(plan, bestand, ['cpu', 'gibt-es-nicht'], behalten).map((p) => p.id)
    // Der vorhandene Prozessor schlägt den selbst gewählten, einen zweiten braucht niemand.
    expect(vorgaben(true)).toEqual(['habe-cpu', 'grafikkarte'])
    expect(vorgaben(false)).toEqual(['habe-cpu'])
  })

  test('Suchlinks enthalten den Namen und sonst nichts', () => {
    const links = marktplaetze(leeresProdukt('grafikkarte', 'GTX 1060 & Co'))
    expect(links.length).toBeGreaterThan(1)
    for (const { url } of links) {
      expect(url).toMatch(/^https:/)
      expect(url).toContain('GTX%201060%20%26%20Co')
    }
  })
})

describe('Was noch fehlt', () => {
  test('ein begonnener PC nennt die Teile, ohne die er nicht läuft', () => {
    expect(fehlt(setze(leer, ausKatalog(alle('cpu')[0]!), welt))).toEqual(['mainboard', 'ram', 'ssd', 'netzteil', 'gehaeuse'])
  })

  test('ein NAS braucht eine Festplatte', () => {
    const mitNas = setze(leer, ausKatalog(alle('nas')[0]!), welt)
    expect(fehlt(mitNas)).toEqual(['festplatte'])
    expect(fehlt(setze(mitNas, ausKatalog(alle('festplatte')[0]!), welt))).toEqual([])
  })

  test('ohne PC-Teile und beim fertigen PC fehlt nichts', () => {
    expect(fehlt(setze(leer, ausKatalog(alle('maus')[0]!), welt))).toEqual([])
    expect(fehlt(empfohlen)).toEqual([])
  })
})

describe('Die Angaben aus dem Assistenten gehen mit', () => {
  const umfang = (s: Setup) => s.antworten?.umfang.toSorted()
  const mitHeadset = (() => {
    const e = empfehle({ ...gamingAntworten, umfang: ['pc', 'monitor', 'headset'], budgetCent: 200000 }, welt)
    if (e.art !== 'ok') throw new Error(e.art)
    return e.setup
  })()

  test('was man entfernt, will man nicht mehr, was man dazunimmt, schon', () => {
    const ohne = entferne(mitHeadset, 'headset', welt)
    expect(umfang(ohne)).toEqual(['monitor', 'pc'])
    expect(umfang(setze(ohne, ausKatalog(alle('headset')[0]!), welt))).toEqual(['headset', 'monitor', 'pc'])
    expect(umfang(setze(mitHeadset, ausKatalog(alle('maus')[0]!), welt))).toEqual(['headset', 'maus', 'monitor', 'pc'])
  })

  test('Tauschen und einzelne PC-Teile ändern daran nichts', () => {
    expect(umfang(setze(mitHeadset, ausKatalog(alle('headset')[1]!), welt))).toEqual(umfang(mitHeadset))
    expect(umfang(entferne(mitHeadset, 'netzteil', welt))).toEqual(umfang(mitHeadset))
  })

  test('etwas muss übrig bleiben', () => {
    const nurMonitor = { ...mitHeadset, antworten: { ...mitHeadset.antworten!, umfang: ['monitor' as const] } }
    expect(umfang(entferne(nurMonitor, 'monitor', welt))).toEqual(['monitor'])
  })
})

describe('Was sich zwischen zwei Ständen geändert hat', () => {
  const produkte = welt.katalog.filter((p) => p.kategorie === 'monitor')
  const nimm = (s: Setup, i: number, statt?: string) => setze(s, { kategorie: 'monitor', teil: { art: 'katalog', produktId: produkte[i]!.id }, statt }, welt)
  const eins = nimm(leeresSetup('a', 'A'), 0)

  test('neu, getauscht und andere Anzahl zählen, Weggefallenes nicht', () => {
    expect(geaendert(leeresSetup('a', 'A'), eins)).toEqual(['monitor'])
    expect(geaendert(eins, nimm(eins, 1, 'monitor'))).toEqual(['monitor'])
    expect(geaendert(eins, setzeMenge(eins, 'monitor', 2, welt))).toEqual(['monitor'])
    expect(geaendert(eins, entferne(eins, 'monitor', welt))).toEqual([])
  })

  test('dasselbe Teil bleibt dasselbe, auch wenn es festgelegt oder neu begründet wird', () => {
    expect(geaendert(eins, fixiere(eins, 'monitor', false, welt))).toEqual([])
    expect(geaendert(eins, { ...eins, budgetCent: 5 })).toEqual([])
  })
})
