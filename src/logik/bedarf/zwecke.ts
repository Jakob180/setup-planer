import type { Antworten, Aufloesung, Dienst, Fach, ProgrammierArt, VideoArt, Zweck } from '../modell'

export type Spanne = { min: number; ziel: number }

/** Was eine Aufgabe vom Rechner verlangt. Woher die Werte kommen, steht mit Links in docs/regeln.md. */
export type Anspruch = {
  kerne: Spanne
  ramGb: Spanne
  ssdGb: Spanne
  /** Speicher der eigenen Grafikkarte. 0 heißt: Die Grafikeinheit im Prozessor genügt. */
  vramGb: Spanne
  /** Die Programme rechnen über CUDA, das gibt es nur bei NVIDIA. */
  nurNvidia: boolean
  /** Hier wird oft gewartet, bis der Prozessor fertig ist. Deshalb zählen Kerne doppelt. */
  rechenlast: boolean
}

type Kurz = { kerne: [number, number]; ram: [number, number]; ssd: [number, number]; vram?: [number, number]; nurNvidia?: true; rechenlast?: true }

const spanne = ([min, ziel]: [number, number]): Spanne => ({ min, ziel })
const anspruch = (k: Kurz): Anspruch => ({
  kerne: spanne(k.kerne), ramGb: spanne(k.ram), ssdGb: spanne(k.ssd), vramGb: spanne(k.vram ?? [0, 0]),
  nurNvidia: k.nurNvidia ?? false, rechenlast: k.rechenlast ?? false,
})

const EINFACH = anspruch({ kerne: [4, 4], ram: [16, 16], ssd: [500, 500] })
const VIEL_GLEICHZEITIG = anspruch({ kerne: [4, 6], ram: [16, 32], ssd: [500, 500] })

const VRAM_SPIELE: Record<Aufloesung, number> = { fhd: 6, wqhd: 8, uhd: 12 }

const SCHULE: Record<Fach, Anspruch> = {
  texte: EINFACH,
  programmieren: anspruch({ kerne: [4, 6], ram: [16, 16], ssd: [500, 500] }),
  medien: anspruch({ kerne: [4, 6], ram: [16, 32], ssd: [500, 1000] }),
  cad: anspruch({ kerne: [4, 6], ram: [16, 32], ssd: [500, 1000], vram: [4, 8] }),
}

const PROGRAMMIEREN: Record<ProgrammierArt, Anspruch> = {
  web: VIEL_GLEICHZEITIG,
  apps: anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [500, 1000], rechenlast: true }),
  spiele: anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [1000, 2000], vram: [8, 12], rechenlast: true }),
  container: anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [500, 1000], rechenlast: true }),
  ki: anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [1000, 2000], vram: [8, 16], nurNvidia: true, rechenlast: true }),
}

const VIDEO: Record<VideoArt, Anspruch> = {
  foto: anspruch({ kerne: [4, 6], ram: [16, 32], ssd: [500, 1000] }),
  'video-fhd': anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [1000, 2000], vram: [4, 8], rechenlast: true }),
  'video-4k': anspruch({ kerne: [8, 12], ram: [32, 64], ssd: [1000, 2000], vram: [8, 12], rechenlast: true }),
}

/** Nur für Dienste, die auf dem PC laufen. Ein NAS bringt seinen eigenen Rechner mit. */
const DIENST: Record<Dienst, Anspruch> = {
  dateien: EINFACH,
  backup: EINFACH,
  medien: EINFACH,
  'smart-home': EINFACH,
  container: VIEL_GLEICHZEITIG,
  spieleserver: VIEL_GLEICHZEITIG,
}

const groesser = (a: Spanne, b: Spanne): Spanne => ({ min: Math.max(a.min, b.min), ziel: Math.max(a.ziel, b.ziel) })
const strenger = (a: Anspruch, b: Anspruch): Anspruch => ({
  kerne: groesser(a.kerne, b.kerne), ramGb: groesser(a.ramGb, b.ramGb), ssdGb: groesser(a.ssdGb, b.ssdGb), vramGb: groesser(a.vramGb, b.vramGb),
  nurNvidia: a.nurNvidia || b.nurNvidia, rechenlast: a.rechenlast || b.rechenlast,
})

/** Die Angaben zu einem Zweck, aber nur, wenn er auch gewählt ist */
export const angaben = <Z extends Zweck>(a: Antworten, zweck: Z): Antworten[Z] | null => (a.zwecke.includes(zweck) ? a[zweck] : null)

/** Dateien und Dienste laufen auf dem geplanten PC. Ein Laptop taugt dafür nicht, dann wird es ein NAS. */
export const serverAufPc = (a: Antworten) => angaben(a, 'server')?.geraet === 'pc' && a.vorlieben.geraet !== 'laptop'

/** Wer nur Dateien auf ein NAS legen will, braucht dafür keinen neuen PC. */
export const brauchtRechner = (a: Antworten) => a.zwecke.some((z) => z !== 'server') || serverAufPc(a)

/** Monitore und Stunden werden nur einmal gefragt: bei Office oder, wenn das fehlt, beim Programmieren. */
export const arbeitsplatz = (a: Antworten) => angaben(a, 'office') ?? angaben(a, 'programmieren')

/** Alle gewählten Zwecke zusammen. Es gilt überall der strengste Wert. */
export function gesamtAnspruch(a: Antworten): Anspruch {
  const gaming = angaben(a, 'gaming')
  const vram = gaming ? VRAM_SPIELE[gaming.aufloesung] : 0
  return [
    ...(gaming ? [anspruch({ kerne: [6, 6], ram: [16, 32], ssd: [500, 1000], vram: [vram, vram] })] : []),
    ...(angaben(a, 'office')?.programme ?? []).map((p) => (p === 'grosse-tabellen' || p === 'viele-gleichzeitig' ? VIEL_GLEICHZEITIG : EINFACH)),
    ...(angaben(a, 'schule')?.faecher ?? []).map((f) => SCHULE[f]),
    ...(angaben(a, 'programmieren')?.arten ?? []).map((p) => PROGRAMMIEREN[p]),
    ...(angaben(a, 'video')?.arten ?? []).map((v) => VIDEO[v]),
    ...(angaben(a, 'streaming') ? [anspruch({ kerne: [6, 8], ram: [16, 32], ssd: [500, 1000], rechenlast: true })] : []),
    ...(serverAufPc(a) ? a.server!.dienste.map((d) => DIENST[d]) : []),
  ].reduce(strenger, EINFACH)
}
