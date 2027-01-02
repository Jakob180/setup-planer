/**
 * Liest die Übersichtsseiten von Alternate und schreibt daten/markt.json: was Teile heute neu kosten, die nicht in
 * unserem Katalog stehen.
 *
 *   npm run markt
 *
 * Läuft einmal am Tag auf GitHub, gleich nach den Katalogpreisen. Regeln und Grenzen stehen in docs/daten-pflegen.md.
 */
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { setTimeout as warte } from 'node:timers/promises'
import type { Markt } from '../../src/logik/vergleichspreis'
import { darfAbrufen } from '../preise/robots.ts'
import { ABTEILUNGEN } from './deute.ts'
import { liesListe, seitenZahl, type Eintrag } from './liste.ts'
import { alsDatei, fasseZusammen, type Abteilung } from './zusammen.ts'

const ZIEL = new URL('../../daten/markt.json', import.meta.url)
const SHOP = 'https://www.alternate.at'
const KENNUNG = 'Mozilla/5.0 (compatible; Preisabruf/1.0)'
const PAUSE_MS = 3000

const heute = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna' })
const hole = (pfad: string) => fetch(SHOP + pfad, { headers: { 'user-agent': KENNUNG, 'accept-language': 'de-AT,de' }, signal: AbortSignal.timeout(40_000) })

class Gesperrt extends Error {}

async function seite(pfad: string): Promise<string> {
  for (let versuch = 1; ; versuch++) {
    await warte(PAUSE_MS * versuch)
    try {
      const antwort = await hole(pfad)
      if (antwort.status === 403 || antwort.status === 429) throw new Gesperrt(`${antwort.status}, der Shop will das nicht. Schluss für heute`)
      if (!antwort.ok) throw new Error(`Status ${antwort.status}`)
      return await antwort.text()
    } catch (e) {
      if (e instanceof Gesperrt || versuch === 3) throw e
    }
  }
}

async function abteilung(pfad: string): Promise<Eintrag[]> {
  const erste = await seite(pfad)
  const eintraege = liesListe(erste)
  for (let n = 2; n <= seitenZahl(erste); n++) eintraege.push(...liesListe(await seite(`${pfad}?page=${n}`)))
  return eintraege
}

const alt: Markt = existsSync(ZIEL) ? JSON.parse(readFileSync(ZIEL, 'utf8')) as Markt : {}
const robots = await hole('/robots.txt')
// Ohne robots.txt gibt es keine Einschränkung. Antwortet der Server gar nicht richtig, lassen wir ihn in Ruhe.
if (!robots.ok && robots.status !== 404) throw new Error(`robots.txt: ${robots.status}`)
const regeln = robots.ok ? await robots.text() : ''

const ergebnisse: Abteilung[] = []
for (const { kategorie, pfad } of ABTEILUNGEN) {
  const adresse = encodeURI(`/${pfad}`)
  try {
    if (!darfAbrufen(regeln, adresse)) throw new Error('vom Shop gesperrt')
    ergebnisse.push({ kategorie, eintraege: await abteilung(adresse) })
  } catch (e) {
    ergebnisse.push({ kategorie, fehler: e instanceof Error ? e.message : String(e) })
    if (e instanceof Gesperrt) break
  }
}

const { markt, zeilen, kaputt } = fasseZusammen(ergebnisse, alt, heute)
for (const z of zeilen) console.log(z)
writeFileSync(ZIEL, alsDatei(markt))
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `kaputt=${kaputt.join(' ')}\n`)
