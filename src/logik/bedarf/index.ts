import { PC_TEILE, freieId, type Antworten, type Aufloesung, type Kategorie, type Produkt } from '../modell'

/** Was das Setup können muss (min) und was gut wäre (ziel). Begründet in docs/regeln.md. */
export type Bedarf = {
  plaetze: Platz[]
  gaming: NonNullable<Antworten['gaming']> | null
  grafikkarteNoetig: boolean
  minVramGb: number
  cpu: { minKerne: number; zielKerne: number; spieleleistungBekannt: boolean }
  ramGb: Spanne
  ssdGb: Spanne
  wlan: boolean
  wuensche: Omit<Antworten['vorlieben'], 'wlan'>
}

type Spanne = { min: number; ziel: number }

/** Ein Platz im Setup, der mit einem Produkt besetzt werden soll. */
export type Platz = {
  id: string
  kategorie: Kategorie
  menge: number
  monitor?: MonitorBedarf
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

const VRAM: Record<Aufloesung, number> = { fhd: 6, wqhd: 8, uhd: 12 }
const OFFICE_HZ = 60

export function leiteBedarfAb(a: Antworten, gegeben: Gegeben[] = a.vorhanden.map((produkt, i) => ({ id: `habe-${i}`, menge: 1, produkt }))): Bedarf {
  const gaming = a.zwecke.includes('gaming') ? a.gaming : null
  const office = a.zwecke.includes('office') ? a.office : null
  const anspruchsvoll = office?.programme.some((p) => p === 'grosse-tabellen' || p === 'viele-gleichzeitig') ?? false

  return {
    plaetze: plaetze(a, gegeben),
    gaming,
    grafikkarteNoetig: gaming !== null,
    minVramGb: gaming ? VRAM[gaming.aufloesung] : 0,
    cpu: {
      minKerne: gaming ? 6 : 4,
      zielKerne: gaming || anspruchsvoll ? 6 : 4,
      spieleleistungBekannt: gaming !== null,
    },
    ramGb: { min: 16, ziel: gaming || anspruchsvoll ? 32 : 16 },
    ssdGb: { min: 500, ziel: gaming ? 1000 : 500 },
    wlan: a.vorlieben.wlan,
    wuensche: { leise: a.vorlieben.leise, klein: a.vorlieben.klein, rgb: a.vorlieben.rgb, farbe: a.vorlieben.farbe },
  }
}

/** Was ein Monitor können soll. Gespielt wird nur am ersten, alle weiteren sind Nebenmonitore. */
export function monitorBedarf(a: Antworten, id: string): MonitorBedarf {
  const stunden = a.zwecke.includes('office') ? (a.office?.stundenProTag ?? 0) : 0
  const fuerOffice: MonitorBedarf = {
    aufloesung: null,
    zielAufloesung: stunden >= 6 ? 'wqhd' : 'fhd',
    zielHz: OFFICE_HZ,
    hoehenverstellbar: stunden >= 4,
  }
  const gaming = a.zwecke.includes('gaming') ? a.gaming : null
  return gaming && id === 'monitor'
    ? { ...fuerOffice, aufloesung: gaming.aufloesung, zielAufloesung: gaming.aufloesung, zielHz: gaming.zielFps }
    : fuerOffice
}

function plaetze(a: Antworten, gegeben: Gegeben[]): Platz[] {
  const gaming = a.zwecke.includes('gaming')
  const da = (k: Kategorie) => gegeben.reduce((s, g) => s + (g.produkt.kategorie === k ? g.menge : 0), 0)
  // Ein Prozessor ohne Grafikeinheit braucht auch im Büro eine Grafikkarte, sonst bleibt der Bildschirm schwarz.
  const karteNoetig = gaming || gegeben.some(({ produkt: p }) => p.kategorie === 'cpu' && p.daten.grafik === false)
  const liste: Platz[] = []

  if (a.umfang.includes('pc')) {
    for (const kategorie of PC_TEILE) {
      if (da(kategorie) > 0 || (kategorie === 'grafikkarte' && !karteNoetig)) continue
      liste.push({ id: kategorie, kategorie, menge: 1 })
    }
  }

  if (a.umfang.includes('monitor')) {
    const monitor = (id: string, menge: number) => liste.push({ id, kategorie: 'monitor', menge, monitor: monitorBedarf(a, id) })
    const fehlen = Math.max(0, (a.zwecke.includes('office') ? (a.office?.monitore ?? 1) : 1) - da('monitor'))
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

  for (const kategorie of ['tastatur', 'maus', 'headset', 'betriebssystem'] as const) {
    if (a.umfang.includes(kategorie) && da(kategorie) === 0) liste.push({ id: kategorie, kategorie, menge: 1 })
  }
  return liste
}
