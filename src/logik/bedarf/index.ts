import { PC_TEILE, freieId, type Antworten, type Aufloesung, type Kategorie, type Produkt, type UmfangTeil } from '../modell'
import { angaben, arbeitsplatz, brauchtRechner, gesamtAnspruch, serverAufPc, type Spanne } from './zwecke'

export { arbeitsplatz, brauchtRechner, serverAufPc } from './zwecke'

/** Was das Setup können muss (min) und was gut wäre (ziel). Begründet in docs/regeln.md. */
export type Bedarf = {
  plaetze: Platz[]
  gaming: NonNullable<Antworten['gaming']> | null
  grafikkarteNoetig: boolean
  minVramGb: number
  /** 0, wenn mehr Grafikspeicher nichts bringt. Beim Spielen entscheiden die FPS. */
  zielVramGb: number
  nurNvidia: boolean
  cpu: { minKerne: number; zielKerne: number; spieleleistungBekannt: boolean; rechenlast: boolean }
  ramGb: Spanne
  ssdGb: Spanne
  laptop: LaptopBedarf
  server: ServerBedarf | null
  /** Stunden am Schreibtisch, 0 = nicht gefragt */
  stundenProTag: number
  tischBreiteCm: number
  /** Der Laptop ist fast jeden Tag in der Tasche. */
  unterwegs: boolean
  wlan: boolean
  wuensche: Omit<Antworten['vorlieben'], 'wlan' | 'geraet'>
}

type LaptopBedarf = {
  mitSystem: boolean
  /** Viele Spiele und CAD-Programme gibt es für macOS nicht. */
  nurWindows: boolean
  /** Prozessoren mit ARM-Technik (Snapdragon) führen manche Windows-Programme gar nicht oder nur gebremst aus. */
  keinArm: boolean
}

type ServerBedarf = { aufNas: boolean; platten: number; platteGb: number; nasRamGb: Spanne }

/** Ein Platz im Setup, der mit einem Produkt besetzt werden soll. */
export type Platz = {
  id: string
  kategorie: Kategorie
  menge: number
  monitor?: MonitorBedarf
  /** Nur diese Arten kommen infrage, z. B. ein Router und kein Switch. */
  arten?: string[]
}

export type MonitorBedarf = {
  /** Muss genau stimmen; `null`, wenn jede Auflösung geht */
  aufloesung: Aufloesung | null
  zielAufloesung: Aufloesung
  zielHz: number
  hoehenverstellbar: boolean
}

/** Ein Teil, das schon feststeht, weil es vorhanden oder selbst gewählt ist. Es belegt seinen Platz. */
export type Gegeben = { id: string; menge: number; produkt: Produkt }

export const NEBENMONITOR = 'monitor-neben'

const OFFICE_HZ = 60
const TISCH_CM = [120, 140, 180]
/** Gehört zu einem Rechner. Ohne ihn wird nichts davon geplant. */
const AM_RECHNER: UmfangTeil[] = ['pc', 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem', 'lautsprecher', 'mikrofon', 'webcam', 'tasche']

export function leiteBedarfAb(a: Antworten, gegeben: Gegeben[] = a.vorhanden.map((produkt, i) => ({ id: `habe-${i}`, menge: 1, produkt }))): Bedarf {
  const { kerne, ramGb, ssdGb, vramGb, nurNvidia, rechenlast } = gesamtAnspruch(a)
  const gaming = angaben(a, 'gaming')
  const schule = angaben(a, 'schule')
  const programmieren = angaben(a, 'programmieren')
  const cad = schule?.faecher.includes('cad') ?? false
  // Für Texte und Browser genügt zur Not ein einfacher Laptop. Beim PC kostet der Unterschied wenig, dort bleibt es bei 16 GB.
  const einfacherLaptop = a.vorlieben.geraet === 'laptop' && ramGb.ziel <= 16

  return {
    plaetze: plaetze(a, gegeben, vramGb.min > 0),
    gaming,
    grafikkarteNoetig: vramGb.min > 0,
    minVramGb: vramGb.min,
    zielVramGb: vramGb.ziel,
    nurNvidia,
    cpu: { minKerne: kerne.min, zielKerne: kerne.ziel, spieleleistungBekannt: gaming !== null, rechenlast },
    ramGb: einfacherLaptop ? { ...ramGb, min: 8 } : ramGb,
    ssdGb: einfacherLaptop ? { ...ssdGb, min: 256 } : ssdGb,
    laptop: {
      mitSystem: a.umfang.includes('betriebssystem'),
      nurWindows: gaming !== null || cad,
      keinArm: gaming !== null || cad || (schule?.faecher.includes('programmieren') ?? false) || (programmieren?.arten.some((p) => p !== 'web') ?? false),
    },
    server: serverBedarf(a),
    stundenProTag: arbeitsplatz(a)?.stundenProTag ?? 0,
    tischBreiteCm: TISCH_CM[(arbeitsplatz(a)?.monitore ?? 1) - 1]!,
    unterwegs: schule?.unterwegs ?? false,
    wlan: a.vorlieben.wlan,
    wuensche: { leise: a.vorlieben.leise, klein: a.vorlieben.klein, rgb: a.vorlieben.rgb, farbe: a.vorlieben.farbe },
  }
}

function serverBedarf(a: Antworten): ServerBedarf | null {
  const server = angaben(a, 'server')
  if (!server) return null
  const rechnetSelbst = server.dienste.some((d) => d !== 'dateien' && d !== 'backup')
  return {
    aufNas: !serverAufPc(a),
    // Zwei gleiche Platten: Fällt eine aus, ist auf der anderen noch alles da.
    platten: server.ausfallsicher ? 2 : 1,
    platteGb: server.speicherTb * 1000,
    nasRamGb: rechnetSelbst ? { min: 4, ziel: 8 } : { min: 1, ziel: 2 },
  }
}

/** Was ein Monitor können soll. Gespielt wird nur am ersten, alle weiteren sind Nebenmonitore. */
export function monitorBedarf(a: Antworten, id: string): MonitorBedarf {
  const stunden = arbeitsplatz(a)?.stundenProTag ?? 0
  const video = id === NEBENMONITOR ? null : angaben(a, 'video')
  const zumArbeiten: MonitorBedarf = {
    aufloesung: null,
    zielAufloesung: video?.arten.includes('video-4k') ? 'uhd' : video || stunden >= 6 ? 'wqhd' : 'fhd',
    zielHz: OFFICE_HZ,
    hoehenverstellbar: stunden >= 4,
  }
  const gaming = angaben(a, 'gaming')
  return gaming && id === 'monitor'
    ? { ...zumArbeiten, aufloesung: gaming.aufloesung, zielAufloesung: gaming.aufloesung, zielHz: gaming.zielFps }
    : zumArbeiten
}

/** Kategorien wie „Licht“ umfassen Verschiedenes. Welche Art davon gemeint ist, hängt vom Zweck ab. */
export function artenFuer(a: Antworten, kategorie: Kategorie): string[] | undefined {
  switch (kategorie) {
    case 'netzwerk': return ['router']
    case 'kabel': return ['lan']
    case 'licht': return angaben(a, 'streaming')?.kamera ? ['videoleuchte'] : ['schreibtischlampe', 'monitorleuchte']
    case 'tasche': return angaben(a, 'schule')?.unterwegs ? ['rucksack', 'tasche'] : undefined
    default: return undefined
  }
}

function plaetze(a: Antworten, gegeben: Gegeben[], brauchtGrafikkarte: boolean): Platz[] {
  const gaming = a.zwecke.includes('gaming')
  const da = (k: Kategorie) => gegeben.reduce((s, g) => s + (g.produkt.kategorie === k ? g.menge : 0), 0)
  // Ein Prozessor ohne Grafikeinheit braucht auch im Büro eine Grafikkarte, sonst bleibt der Bildschirm schwarz.
  const karteNoetig = brauchtGrafikkarte || gegeben.some(({ produkt: p }) => p.kategorie === 'cpu' && p.daten.grafik === false)
  const umfang = brauchtRechner(a) ? a.umfang : a.umfang.filter((u) => !AM_RECHNER.includes(u))
  const laptop = a.vorlieben.geraet === 'laptop'
  const liste: Platz[] = []
  const einzeln = (kategorie: Kategorie) => {
    const arten = artenFuer(a, kategorie)
    if (da(kategorie) === 0) liste.push({ id: kategorie, kategorie, menge: 1, ...(arten && { arten }) })
  }

  if (umfang.includes('pc')) {
    if (laptop) einzeln('laptop')
    else for (const kategorie of PC_TEILE) if (kategorie !== 'grafikkarte' || karteNoetig) einzeln(kategorie)
  }

  if (umfang.includes('monitor')) {
    const monitor = (id: string, menge: number) => liste.push({ id, kategorie: 'monitor', menge, monitor: monitorBedarf(a, id) })
    const fehlen = Math.max(0, (arbeitsplatz(a)?.monitore ?? 1) - da('monitor'))
    const spielMonitorDa = gegeben.some((g) => g.produkt.kategorie === 'monitor' && g.id !== NEBENMONITOR)
    if (gaming && !spielMonitorDa) {
      monitor('monitor', 1)
      if (fehlen > 1) monitor(NEBENMONITOR, fehlen - 1)
    } else if (fehlen > 0) {
      // Ist der Spielemonitor schon da, bekommt der zweite nie dessen Namen, sonst würde er wie einer geplant.
      const id = freieId('monitor', [...gegeben.map((g) => g.id), ...(gaming ? ['monitor'] : [])])
      monitor(id, fehlen)
    }
  }

  for (const kategorie of ['tastatur', 'maus', 'headset', 'betriebssystem', 'lautsprecher', 'mikrofon', 'webcam', 'tisch', 'stuhl', 'licht', 'netzwerk', 'tasche'] as const) {
    // Beim Laptop ist das Betriebssystem schon dabei.
    if (umfang.includes(kategorie) && !(kategorie === 'betriebssystem' && laptop)) einzeln(kategorie)
  }
  if (umfang.includes('netzwerk') && !a.vorlieben.wlan) einzeln('kabel')

  const server = serverBedarf(a)
  if (server) {
    if (server.aufNas) einzeln('nas')
    const fehlen = server.platten - da('festplatte')
    if (fehlen > 0) liste.push({ id: 'festplatte', kategorie: 'festplatte', menge: fehlen })
  }
  return liste
}
