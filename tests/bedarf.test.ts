import { describe, expect, test } from 'vitest'
import { brauchtRechner, leiteBedarfAb, monitorBedarf } from '../src/logik/bedarf'
import { leeresProdukt, type Antworten, type Aufloesung, type Kategorie, type Zweck } from '../src/logik/modell'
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

/** Antworten mit genau einem Zweck, alles andere bleibt wie beim Office-Beispiel. */
const nur = (zweck: Zweck, angaben: object, mehr: Partial<Antworten> = {}): Antworten => ({ ...officeAntworten, office: null, zwecke: [zweck], [zweck]: angaben, ...mehr })
const mitLaptop: Partial<Antworten> = { vorlieben: { ...officeAntworten.vorlieben, geraet: 'laptop' } }
const server = (s: Partial<NonNullable<Antworten['server']>> = {}, mehr: Partial<Antworten> = {}) =>
  nur('server', { dienste: ['dateien'], speicherTb: 4, ausfallsicher: true, geraet: 'nas', ...s }, mehr)

describe('Schule, Programmieren, Video und Streaming', () => {
  test('Texte schreiben braucht nicht mehr als einfaches Office', () => {
    expect(leiteBedarfAb(nur('schule', { faecher: ['texte'], unterwegs: false }))).toMatchObject({
      grafikkarteNoetig: false, cpu: { minKerne: 4, zielKerne: 4 }, ramGb: { min: 16, ziel: 16 }, ssdGb: { min: 500, ziel: 500 },
    })
  })

  test('technisches Zeichnen braucht eine eigene Grafikkarte', () => {
    const b = leiteBedarfAb(nur('schule', { faecher: ['texte', 'cad'], unterwegs: false }))
    expect(b).toMatchObject({ grafikkarteNoetig: true, minVramGb: 4, zielVramGb: 8, ramGb: { ziel: 32 } })
    expect(b.plaetze.map((p) => p.id)).toContain('grafikkarte')
  })

  test('KI auf der Grafikkarte braucht NVIDIA, andere Programme nicht', () => {
    const programmieren = (arten: string[]) => leiteBedarfAb(nur('programmieren', { arten, monitore: 1, stundenProTag: 4 }))
    expect(programmieren(['ki'])).toMatchObject({ nurNvidia: true, minVramGb: 8, zielVramGb: 16 })
    expect(programmieren(['web'])).toMatchObject({ nurNvidia: false, grafikkarteNoetig: false })
  })

  test('4K-Video braucht 32 GB Arbeitsspeicher, Fotos kommen ohne Grafikkarte aus', () => {
    expect(leiteBedarfAb(nur('video', { arten: ['foto', 'video-4k'] }))).toMatchObject({ ramGb: { min: 32 }, minVramGb: 8, cpu: { minKerne: 8 } })
    expect(leiteBedarfAb(nur('video', { arten: ['foto'] }))).toMatchObject({ ramGb: { min: 16, ziel: 32 }, grafikkarteNoetig: false })
  })

  test('mehrere Zwecke zusammen: überall gilt der strengere Wert', () => {
    const a: Antworten = { ...gamingAntworten, zwecke: ['gaming', 'video'], video: { arten: ['video-4k'] } }
    expect(leiteBedarfAb(a)).toMatchObject({ minVramGb: 8, ramGb: { min: 32 }, cpu: { minKerne: 8, spieleleistungBekannt: true } })
  })

  test('ein abgewählter Zweck zählt nicht mehr, auch wenn die Angaben noch da sind', () => {
    expect(leiteBedarfAb({ ...officeAntworten, video: { arten: ['video-4k'] } }).ramGb.min).toBe(16)
  })

  test('Monitore und Stunden kommen vom Programmieren, wenn Office nicht gewählt ist', () => {
    const a = nur('programmieren', { arten: ['web'], monitore: 2, stundenProTag: 6 })
    expect(plaetze(a)).toContain('2x monitor')
    expect(leiteBedarfAb(a).stundenProTag).toBe(6)
    expect(leiteBedarfAb({ ...a, zwecke: ['office', 'programmieren'], office: officeAntworten.office }).stundenProTag).toBe(3)
  })

  test('für 4K-Video ist auch ein 4K-Monitor das Ziel, Pflicht ist er nicht', () => {
    expect(monitorBedarf(nur('video', { arten: ['video-4k'] }), 'monitor')).toMatchObject({ aufloesung: null, zielAufloesung: 'uhd' })
  })
})

describe('Laptop statt PC', () => {
  const schule = nur('schule', { faecher: ['texte'], unterwegs: true }, { ...mitLaptop, umfang: ['pc', 'monitor', 'betriebssystem', 'tasche'] })

  test('ersetzt alle PC-Teile und bringt sein Betriebssystem mit', () => {
    expect(plaetze(schule)).toEqual(['1x laptop', '1x monitor', '1x tasche'])
    expect(leiteBedarfAb(schule).laptop).toMatchObject({ mitSystem: true })
  })

  test('soll Windows nicht dabei sein, darf er auch ohne Betriebssystem kommen', () => {
    expect(leiteBedarfAb({ ...schule, umfang: ['pc'] }).laptop).toMatchObject({ mitSystem: false })
  })

  test('für einfache Aufgaben reichen im Notfall 8 GB und 256 GB, das Ziel bleibt gleich', () => {
    expect(leiteBedarfAb(schule)).toMatchObject({ ramGb: { min: 8, ziel: 16 }, ssdGb: { min: 256, ziel: 500 } })
    expect(leiteBedarfAb(nur('video', { arten: ['foto'] }, mitLaptop)).ramGb.min).toBe(16)
  })

  test('Spiele und technisches Zeichnen brauchen Windows mit Intel oder AMD, Programmieren nur Letzteres', () => {
    const laptop = (a: Antworten) => leiteBedarfAb({ ...a, ...mitLaptop }).laptop
    expect(laptop(gamingAntworten)).toMatchObject({ nurWindows: true, keinArm: true })
    expect(laptop(nur('schule', { faecher: ['cad'], unterwegs: true }))).toMatchObject({ nurWindows: true, keinArm: true })
    expect(laptop(nur('programmieren', { arten: ['container'], monitore: 1, stundenProTag: 4 }))).toMatchObject({ nurWindows: false, keinArm: true })
    expect(laptop(schule)).toMatchObject({ nurWindows: false, keinArm: false })
  })

  test('wer viel unterwegs ist, bekommt einen Rucksack oder eine Tasche und keine bloße Hülle', () => {
    const arten = (unterwegs: boolean) => leiteBedarfAb({ ...schule, schule: { faecher: ['texte'], unterwegs } }).plaetze.find((p) => p.id === 'tasche')?.arten
    expect(arten(true)).toEqual(['rucksack', 'tasche'])
    expect(arten(false)).toBeUndefined()
  })

  test('ein vorhandener Laptop wird nicht noch einmal geplant', () => {
    expect(plaetze({ ...schule, vorhanden: [leeresProdukt('laptop', 'Mein Laptop')] })).toEqual(['1x monitor', '1x tasche'])
  })
})

describe('Server und NAS', () => {
  test('ein NAS mit zwei gleichen Festplatten, wenn eine ausfallen darf', () => {
    expect(plaetze(server())).toEqual(['1x nas', '2x festplatte'])
    expect(plaetze(server({ ausfallsicher: false }))).toEqual(['1x nas', '1x festplatte'])
    expect(leiteBedarfAb(server({ speicherTb: 8 })).server).toMatchObject({ aufNas: true, platteGb: 8000, platten: 2 })
  })

  test('wer nur ein NAS will, bekommt keinen PC dazu, obwohl er angehakt ist', () => {
    const a = server({}, { umfang: ['pc', 'monitor', 'tastatur', 'betriebssystem', 'tisch'] })
    expect(plaetze(a)).toEqual(['1x tisch', '1x nas', '2x festplatte'])
    expect(brauchtRechner(a)).toBe(false)
    expect(plaetze({ ...a, zwecke: ['server', 'office'], office: officeAntworten.office })).toContain('1x cpu')
  })

  test('läuft alles auf dem PC, kommen die Festplatten dort hinein', () => {
    const b = leiteBedarfAb(server({ geraet: 'pc' }, { umfang: ['pc'] }))
    expect(b.plaetze.map((p) => p.id)).toEqual(expect.arrayContaining(['cpu', 'gehaeuse', 'festplatte']))
    expect(b.plaetze.map((p) => p.id)).not.toContain('nas')
    expect(b.server?.aufNas).toBe(false)
  })

  test('ein Laptop taugt nicht als Server, dann wird es ein NAS', () => {
    expect(plaetze(server({ geraet: 'pc' }, mitLaptop))).toEqual(['1x nas', '2x festplatte'])
  })

  test('Filme, Container und Smart Home brauchen ein NAS mit mehr Arbeitsspeicher', () => {
    const ram = (...dienste: string[]) => leiteBedarfAb(server({ dienste: dienste as never })).server?.nasRamGb
    expect(ram('dateien', 'backup')).toEqual({ min: 1, ziel: 2 })
    expect(ram('dateien', 'container')).toEqual({ min: 4, ziel: 8 })
  })

  test('eine vorhandene Festplatte zählt mit', () => {
    expect(plaetze(server({}, { vorhanden: [leeresProdukt('festplatte', 'Meine Platte')] }))).toEqual(['1x nas', '1x festplatte'])
  })
})

describe('Arbeitsplatz', () => {
  const alles: Antworten = { ...officeAntworten, umfang: ['lautsprecher', 'mikrofon', 'webcam', 'tisch', 'stuhl', 'licht', 'netzwerk'] }
  const platz = (a: Antworten, id: string) => leiteBedarfAb(a).plaetze.find((p) => p.id === id)

  test('alles Angehakte bekommt einen Platz', () => {
    expect(plaetze({ ...alles, vorlieben: { ...alles.vorlieben, wlan: true } })).toEqual(['lautsprecher', 'mikrofon', 'webcam', 'tisch', 'stuhl', 'licht', 'netzwerk'].map((id) => `1x ${id}`))
  })

  test('der Tisch wird mit jedem Monitor breiter', () => {
    const breite = (monitore: number) => leiteBedarfAb({ ...alles, office: { ...officeAntworten.office!, monitore } }).tischBreiteCm
    expect([breite(1), breite(2), breite(3)]).toEqual([120, 140, 180])
  })

  test('Netzwerk heißt Router, ohne WLAN kommt ein Kabel dazu', () => {
    expect(platz(alles, 'netzwerk')?.arten).toEqual(['router'])
    expect(platz(alles, 'kabel')?.arten).toEqual(['lan'])
    expect(platz({ ...alles, vorlieben: { ...alles.vorlieben, wlan: true } }, 'kabel')).toBeUndefined()
  })

  test('eine Videoleuchte gibt es nur zum Streamen mit Kamera', () => {
    expect(platz(alles, 'licht')?.arten).toEqual(['schreibtischlampe', 'monitorleuchte'])
    expect(platz({ ...nur('streaming', { kamera: true }), umfang: ['licht'] }, 'licht')?.arten).toEqual(['videoleuchte'])
    expect(platz({ ...nur('streaming', { kamera: false }), umfang: ['licht'] }, 'licht')?.arten).toEqual(['schreibtischlampe', 'monitorleuchte'])
  })
})
