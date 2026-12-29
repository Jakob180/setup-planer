import type { Antworten, Aufloesung, Kategorie } from '../modell'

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

const PC_TEILE: Kategorie[] = ['cpu', 'kuehler', 'mainboard', 'ram', 'grafikkarte', 'ssd', 'netzteil', 'gehaeuse']
const VRAM: Record<Aufloesung, number> = { fhd: 6, wqhd: 8, uhd: 12 }
const OFFICE_HZ = 60

export function leiteBedarfAb(a: Antworten): Bedarf {
  const gaming = a.zwecke.includes('gaming') ? a.gaming : null
  const office = a.zwecke.includes('office') ? a.office : null
  const anspruchsvoll = office?.programme.some((p) => p === 'grosse-tabellen' || p === 'viele-gleichzeitig') ?? false

  return {
    plaetze: plaetze(a, gaming, office),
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

function plaetze(a: Antworten, gaming: Bedarf['gaming'], office: Antworten['office']): Platz[] {
  const da = (k: Kategorie) => a.vorhanden.filter((p) => p.kategorie === k).length
  const liste: Platz[] = []

  if (a.umfang.includes('pc')) {
    for (const kategorie of PC_TEILE) {
      if (da(kategorie) > 0 || (kategorie === 'grafikkarte' && !gaming)) continue
      liste.push({ id: kategorie, kategorie, menge: 1 })
    }
  }

  if (a.umfang.includes('monitor')) {
    const stunden = office?.stundenProTag ?? 0
    const fuerOffice: MonitorBedarf = {
      aufloesung: null,
      zielAufloesung: stunden >= 6 ? 'wqhd' : 'fhd',
      zielHz: OFFICE_HZ,
      hoehenverstellbar: stunden >= 4,
    }
    const fehlen = Math.max(0, (office?.monitore ?? 1) - da('monitor'))
    const spielMonitorFehlt = gaming !== null && da('monitor') === 0
    if (spielMonitorFehlt) {
      const monitor = { ...fuerOffice, aufloesung: gaming.aufloesung, zielAufloesung: gaming.aufloesung, zielHz: gaming.zielFps }
      liste.push({ id: 'monitor', kategorie: 'monitor', menge: 1, monitor })
      if (fehlen > 1) liste.push({ id: 'monitor-neben', kategorie: 'monitor', menge: fehlen - 1, monitor: fuerOffice })
    } else if (fehlen > 0) {
      liste.push({ id: 'monitor', kategorie: 'monitor', menge: fehlen, monitor: fuerOffice })
    }
  }

  for (const kategorie of ['tastatur', 'maus', 'headset', 'betriebssystem'] as const) {
    if (a.umfang.includes(kategorie) && da(kategorie) === 0) liste.push({ id: kategorie, kategorie, menge: 1 })
  }
  return liste
}
