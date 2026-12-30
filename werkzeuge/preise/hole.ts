/**
 * Holt die Preise aller Katalogprodukte von den Produktseiten der Shops und schreibt daten/preise.json.
 *
 *   npm run preise
 *
 * Läuft einmal am Tag auf GitHub (.github/workflows/preise.yml). Regeln und Grenzen stehen in docs/daten-pflegen.md.
 */
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { setTimeout as warte } from 'node:timers/promises'
import type { Produkt } from '../../src/logik/modell'
import type { Tagespreis, Tagespreise } from '../../src/logik/preise'
import { artikelnummer, liesPreis } from './lies.ts'
import { naechsterPreis } from './regeln.ts'
import { darfAbrufen } from './robots.ts'

const PRODUKTE = new URL('../../daten/produkte/', import.meta.url)
const ZIEL = new URL('../../daten/preise.json', import.meta.url)
const KENNUNG = 'Mozilla/5.0 (compatible; Preisabruf/1.0)'
const PAUSE_MS = 3000
/** Klappt bei einem Shop mehr als das nicht, stimmt etwas Grundsätzliches nicht. Dann bleibt dort alles beim Alten. */
const FEHLER_ANTEIL = 0.3

const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' })
const hole = (adresse: string) => fetch(adresse, { headers: { 'user-agent': KENNUNG, 'accept-language': 'de-AT,de' }, signal: AbortSignal.timeout(30_000) })

const alt = (JSON.parse(readFileSync(ZIEL, 'utf8')) as Tagespreise).preise
const produkte = readdirSync(PRODUKTE).toSorted().flatMap((datei) => JSON.parse(readFileSync(new URL(datei, PRODUKTE), 'utf8')) as Produkt[])

/** Der letzte bekannte Stand: von gestern oder, wenn jünger, der von Hand eingetragene. */
function bisher({ id, preis }: Produkt): Tagespreis {
  const tag = alt[id]
  return tag && tag.datum >= preis!.datum ? tag : { cent: preis!.cent, datum: preis!.datum, lieferbar: preis!.lieferbar }
}

type Ergebnis = { neu: Map<string, Tagespreis>; fehler: string[] }

async function shop(name: string, teile: Produkt[]): Promise<Ergebnis> {
  const neu = new Map<string, Tagespreis>()
  const fehler: string[] = []
  const robots = await hole(`https://${name}/robots.txt`)
  // Ohne robots.txt gibt es keine Einschränkung. Antwortet der Server gar nicht richtig, lassen wir ihn in Ruhe.
  if (!robots.ok && robots.status !== 404) return { neu, fehler: [`robots.txt: ${robots.status}`] }
  const regeln = robots.ok ? await robots.text() : ''

  for (const p of teile) {
    const adresse = p.preis!.url!
    if (!darfAbrufen(regeln, new URL(adresse).pathname)) {
      fehler.push(`${p.id}: vom Shop gesperrt`)
      continue
    }
    await warte(PAUSE_MS)
    try {
      const antwort = await hole(adresse)
      if (antwort.status === 403 || antwort.status === 429) {
        fehler.push(`${p.id}: ${antwort.status}, der Shop will das nicht. Schluss für heute`)
        break
      }
      const gibtEsNicht = antwort.status === 404 || antwort.status === 410
      if (!antwort.ok && !gibtEsNicht) throw new Error(`Status ${antwort.status}`)
      // Verschwundene Produkte leiten manche Shops auf eine Übersicht um.
      const gelesen = gibtEsNicht || artikelnummer(antwort.url) !== artikelnummer(adresse) ? null : liesPreis(await antwort.text(), adresse)
      neu.set(p.id, naechsterPreis(bisher(p), gelesen, heute))
      if (!gelesen) fehler.push(`${p.id}: kein Preis auf der Seite`)
    } catch (e) {
      fehler.push(`${p.id}: ${e instanceof Error ? e.message : String(e)}`)
    }
  }
  return { neu, fehler }
}

const nachShop = Map.groupBy(produkte.filter((p) => p.preis?.url), (p) => new URL(p.preis!.url!).hostname)
const ergebnisse = await Promise.all([...nachShop].map(async ([name, teile]) => {
  const e = await shop(name, teile).catch((x: unknown): Ergebnis => ({ neu: new Map(), fehler: [String(x)] }))
  const ohnePreis = teile.length - teile.filter((p) => e.neu.has(p.id) && !e.fehler.some((f) => f.startsWith(`${p.id}:`))).length
  return { name, teile, ...e, kaputt: ohnePreis / teile.length > FEHLER_ANTEIL }
}))

const preise: Tagespreise['preise'] = {}
for (const p of produkte) {
  if (!p.preis?.url) continue
  const e = ergebnisse.find((x) => x.name === new URL(p.preis!.url!).hostname)!
  const neu = e.kaputt ? undefined : e.neu.get(p.id)
  if (neu ?? alt[p.id]) preise[p.id] = (neu ?? alt[p.id])!
}
for (const { name, teile, neu, fehler, kaputt } of ergebnisse) {
  const geaendert = teile.filter((p) => neu.has(p.id) && neu.get(p.id)!.cent !== bisher(p).cent)
  console.log(`\n${name}: ${neu.size} von ${teile.length} abgerufen, ${geaendert.length} Preise geändert${kaputt ? '. ZU VIELE FEHLER, nichts übernommen' : ''}`)
  for (const p of geaendert) console.log(`  ${p.id}: ${bisher(p).cent / 100} → ${neu.get(p.id)!.cent / 100} €`)
  for (const [id, x] of neu) if (x.auffaellig) console.log(`  AUFFÄLLIG ${id}: ${x.cent / 100} → ${x.auffaellig.cent / 100} €, gilt noch nicht`)
  for (const f of fehler) console.log(`  FEHLER ${f}`)
}

// Eine Zeile je Produkt, damit man in Git sieht, was sich geändert hat.
const stand = ergebnisse.every((e) => e.kaputt) ? (JSON.parse(readFileSync(ZIEL, 'utf8')) as Tagespreise).stand : heute
const zeilen = Object.keys(preise).toSorted().map((id) => `${JSON.stringify(id)}:${JSON.stringify(preise[id])}`)
writeFileSync(ZIEL, `{"stand":"${stand}","preise":{\n${zeilen.join(',\n')}\n}}\n`)
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `kaputt=${ergebnisse.filter((e) => e.kaputt).map((e) => e.name).join(' ')}\n`)
