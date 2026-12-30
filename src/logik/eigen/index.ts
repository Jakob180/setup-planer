import { leeresProdukt, leseEuro, produktSchema, webadresse, type Kategorie, type Preis, type Produkt } from '../modell'
import { mitChip } from './chip'
import { ECKDATEN } from './eckdaten'

export { mitChip, mitChips } from './chip'
export { ECKDATEN, type Eckdatum } from './eckdaten'

/** Ein selbst eingetragenes Teil, so wie es im Formular steht: alles Text, alles darf leer sein. */
export type EigeneEingabe = { kategorie: Kategorie; name: string; preis: string; link: string; eckdaten: Record<string, string> }
/** Fehler je Feld. Eckdaten heißen wie im Produkt, z. B. `watt`. */
export type Eingabefehler = Record<string, string>

export const leereEingabe = (kategorie: Kategorie): EigeneEingabe => ({ kategorie, name: '', preis: '', link: '', eckdaten: {} })

/** Vom Chip hängen diese Werte ab, nicht vom Hersteller der Karte oder der Verpackung. */
const VOM_CHIP: Partial<Record<Kategorie, string[]>> = {
  cpu: ['sockel', 'ramTypen', 'tdpW', 'maxW', 'kerne', 'grafik'],
  grafikkarte: ['vramGb', 'verbrauchW'],
}

export function leseLink(eingabe: string): { url: string; haendler: string } | null {
  const text = eingabe.trim()
  const url = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`
  const rechner = /^https:\/\/([^/?#:@\s]+\.[^/?#:@\s.]+)(?=[/?#:]|$)/i.exec(url)?.[1]
  return rechner && webadresse.safeParse(url).success ? { url, haendler: rechner.toLowerCase().replace(/^www\./, '') } : null
}

/**
 * Prüft die Eingabe und macht ein Produkt daraus. Was leer bleibt, gilt als unbekannt.
 * Wird ein vorhandenes Teil bearbeitet, bleibt alles stehen, was im Formular gleich geblieben ist.
 */
export function eigenesProdukt(e: EigeneEingabe, katalog: Produkt[], heute: string, vorher: Produkt | null = null): { produkt: Produkt } | { fehler: Eingabefehler } {
  const alt = vorher && alsEingabe(vorher)
  const fehler: Eingabefehler = {}
  const fragen = ECKDATEN[e.kategorie] ?? []
  const chip = e.eckdaten.chip?.trim()

  const name = e.name.trim() || fragen.find((f) => f.feld === 'chip')?.optionen?.find((o) => o.wert === chip)?.text || ''
  if (!name) fehler.name = 'Gib dem Teil einen Namen, dann erkennst du es wieder.'

  const cent = leseEuro(e.preis)
  if (e.preis.trim() && cent === null) fehler.preis = 'Trag den Preis als Betrag ein, zum Beispiel 49,90.'
  const link = e.link.trim() ? leseLink(e.link) : null
  if (e.link.trim() && !link) fehler.link = 'Das ist keine gültige Adresse. Sie muss mit https:// beginnen.'
  if (link && !e.preis.trim()) fehler.preis = 'Trag zum Link auch den Preis ein.'
  const preis: Preis | null = alt && alt.preis === e.preis && alt.link === e.link ? vorher.preis : cent === null ? null : {
    cent, datum: heute, haendler: link?.haendler ?? null, url: link?.url ?? null, lieferbar: null,
  }

  const angaben: [string, unknown][] = []
  for (const { feld, komma, lies } of fragen) {
    const text = e.eckdaten[feld]?.trim() ?? ''
    if (alt && text === (alt.eckdaten[feld] ?? '')) continue
    if (!text) {
      if (alt) angaben.push([feld, null])
      continue
    }
    const wert = lies(text)
    if (wert === null) fehler[feld] = `Trag eine ${komma ? '' : 'ganze '}Zahl ein oder lass das Feld leer.`
    else angaben.push([feld, wert])
  }
  if (Object.keys(fehler).length > 0) return { fehler }

  const neuerChip = alt && chip === (alt.eckdaten.chip ?? '') ? undefined : chip
  const gleicherChip = katalog.find((p) => p.kategorie === e.kategorie && 'chip' in p.daten && p.daten.chip === neuerChip)?.daten as Record<string, unknown> | undefined
  const vomChip = (neuerChip === undefined ? [] : (VOM_CHIP[e.kategorie] ?? [])).map((feld) => [feld, gleicherChip?.[feld] ?? null])
  const neu = Object.fromEntries([...vomChip, ...angaben])
  if (!vorher) return { produkt: mitChip(produktSchema.parse({ ...leeresProdukt(e.kategorie, name, neu), preis })) }

  // Was der Nutzer selbst geändert hat, stammt nicht mehr aus der Quelle.
  const quellen = vorher.quellen.map((q) => ({ ...q, felder: q.felder.filter((f) => !(f in neu)) })).filter((q) => q.felder.length > 0)
  const benennung = name === alt!.name ? {} : { hersteller: '', modell: name }
  return { produkt: produktSchema.parse({ ...vorher, ...benennung, preis, quellen, daten: { ...vorher.daten, ...neu } }) }
}

/** Zurück ins Formular, zum Bearbeiten */
export function alsEingabe(p: Produkt): EigeneEingabe {
  const daten = p.daten as Record<string, unknown>
  const eckdaten = (ECKDATEN[p.kategorie] ?? []).flatMap(({ feld, optionen, lies }) => {
    const wert = daten[feld]
    if (wert === null || wert === undefined) return []
    if (!optionen) return [[feld, String(wert).replace('.', ',')]]
    const option = optionen.find((o) => JSON.stringify(lies(o.wert)) === JSON.stringify(wert))
    return option ? [[feld, option.wert]] : []
  })
  return {
    kategorie: p.kategorie,
    name: `${p.hersteller} ${p.modell}`.trim(),
    preis: p.preis ? (p.preis.cent / 100).toLocaleString('de-DE', { minimumFractionDigits: 2, useGrouping: false }) : '',
    link: p.preis?.url ?? '',
    eckdaten: Object.fromEntries(eckdaten),
  }
}
