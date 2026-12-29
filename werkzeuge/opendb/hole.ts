/**
 * Holt die Teile-Datenbank BuildCores OpenDB und schreibt daten/opendb/*.json neu.
 *
 *   npm run teile                         lädt den unten festgelegten Stand
 *   npm run teile -- C:\Pfad\datei.tar.gz  nimmt ein schon geladenes Archiv
 *
 * Neuer Stand: VERSION und ABGERUFEN ändern, dann den Befehl ausführen. Mehr dazu in docs/daten-pflegen.md.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import type { Kategorie } from '../../src/logik/modell'
import { leseTar } from './tar.ts'
import { ORDNER, uebersetze, type Rohteil } from './uebersetze.ts'

const REPO = 'https://github.com/buildcores/buildcores-open-db'
const VERSION = '3c6953f529d0b9e36514b2b38618415819670283'
const ABGERUFEN = '2026-12-29'
const ZIEL = new URL('../../daten/opendb/', import.meta.url)

async function lade(): Promise<Uint8Array> {
  const datei = process.argv[2]
  if (datei) return readFileSync(datei)
  console.log('Lade rund 17 MB von GitHub …')
  const antwort = await fetch(`${REPO}/archive/${VERSION}.tar.gz`)
  if (!antwort.ok) throw new Error(`GitHub antwortet mit ${antwort.status}. Stimmt VERSION?`)
  return new Uint8Array(await antwort.arrayBuffer())
}

const roh = new Map<string, Rohteil[]>()
for (const { name, inhalt } of leseTar(await lade())) {
  const ordner = /\/open-db\/([^/]+)\/[^/]+\.json$/.exec(name)?.[1]
  if (!ordner) continue
  if (!roh.has(ordner)) roh.set(ordner, [])
  roh.get(ordner)!.push(JSON.parse(inhalt.toString()) as Rohteil)
}

mkdirSync(ZIEL, { recursive: true })
for (const [kategorie, ordner] of Object.entries(ORDNER) as [Kategorie, string][]) {
  const eintraege = roh.get(ordner)
  if (!eintraege) throw new Error(`Im Archiv fehlt der Ordner ${ordner}. Hat sich der Aufbau der Datenbank geändert?`)
  const teile = uebersetze(kategorie, eintraege)
  const felder = Object.keys(teile[0]!.daten)
  // Eine Zeile je Teil, damit Änderungen in Git lesbar bleiben. Leere Enden fallen weg.
  const zeilen = teile.map((t) => {
    const werte: unknown[] = [t.id.replace('opendb-', ''), t.hersteller, t.modell, t.farbe, t.rgb, ...felder.map((f) => (t.daten as Record<string, unknown>)[f])]
    while (werte.at(-1) === null) werte.pop()
    return JSON.stringify(werte)
  })
  const kopf = JSON.stringify({ quelle: REPO, version: VERSION, abgerufen: ABGERUFEN, felder })
  writeFileSync(new URL(`${kategorie}.json`, ZIEL), `${kopf.slice(0, -1)},"teile":[\n${zeilen.join(',\n')}\n]}\n`)
  console.log(`${kategorie.padEnd(15)} ${String(teile.length).padStart(5)} von ${eintraege.length}`)
}
