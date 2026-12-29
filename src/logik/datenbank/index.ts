import { leeresProdukt, type Kategorie, type Produkt } from '../modell'

/**
 * Große Teileliste aus BuildCores OpenDB, umgewandelt von werkzeuge/opendb. Preise gibt es dort keine,
 * und wir haben die Angaben nicht geprüft. Deshalb trägt jedes Teil diese Quelle.
 */
export const OPENDB = {
  name: 'BuildCores OpenDB',
  url: 'https://github.com/buildcores/buildcores-open-db',
  lizenz: 'https://creativecommons.org/licenses/by-nc-sa/4.0/deed.de',
  version: '3c6953f529d0b9e36514b2b38618415819670283',
  abgerufen: '2026-12-29',
  rundTeile: 42_000,
}

/** Jede Zeile: Kennung, Hersteller, Modell, Farbe, RGB, dann die Werte zu `felder`. Fehlt am Ende etwas, ist es unbekannt. */
export type Datenbankdatei = { quelle: string; version: string; abgerufen: string; felder: string[]; teile: unknown[][] }

export function entpacke(kategorie: Kategorie, { quelle, abgerufen, felder, teile }: Datenbankdatei): Produkt[] {
  const leer = leeresProdukt(kategorie, 'leer')
  return teile.map(([id, hersteller, modell, farbe = null, rgb = null, ...werte]) => {
    const daten = Object.fromEntries(felder.map((feld, i) => [feld, werte[i] ?? null]))
    const bekannt = Object.entries({ farbe, rgb, ...daten }).filter(([, wert]) => wert !== null).map(([feld]) => feld)
    const quellen = [{ url: quelle, abgerufen, felder: bekannt.length > 0 ? bekannt : ['modell'] }]
    return { ...leer, id: `opendb-${id}`, hersteller, modell, farbe, rgb, quellen, daten } as Produkt
  })
}

export const ausDatenbank = (p: Produkt) => p.quellen.some((q) => q.url === OPENDB.url)

/** "Ryzen 5 5600 (Boxed)" und "Ryzen 5 5600" sind dasselbe Teil. */
const schluessel = (p: Produkt) => `${p.hersteller}${p.modell}`.replace(/\(.*?\)/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')

/** Was im Katalog steht, ist dort geprüft und hat einen Preis. Der Eintrag aus der Datenbank fällt weg. */
export function ohneKatalog(teile: Produkt[], katalog: Produkt[]): Produkt[] {
  const da = new Set(katalog.map(schluessel))
  return teile.filter((p) => !da.has(schluessel(p)))
}

/** Beschreibungen, die in den Namen der Datenbank stecken, aber in keinem Shop */
const BEIWERK: RegExp[] = [
  /\s—\s.*$/, /\s(internal|hdd|3\.5"|\d+\s?rpm)(?=\s|$)/gi,
  /\s(with|w\/|tempered glass|mesh side|acrylic)\b.*$/i, /\s\d+(\.\d+)?"\s.*(monitor|p\b).*$/i, /\s(ssd|m\.2(-\d+)?|2\.5"|pcie|nvme|sata)\b.*$/i,
  /\s(rgb\s)?(wired|wireless|optical|bluetooth)\b.*(keyboard|mouse|mice).*$/i, /\s(am\d\+?|fm\d\+?|lga\s?\d+(-\d)?)(?=\s).*$/i,
  /\s\(\d+\s?x\s?\d+\s?gb\)/gi, /\s\d+(\.\d+)?\s?(mm|cfm)\b/gi, /\sgddr\d\w?\b/gi, /\s(fully|semi|non)[\s-]modular\b/gi, /\s80\+(\s(bronze|silver|gold|platinum|titanium))?(\scertified)?/gi,
  /\s(ddr\d\s)?(micro[\s-]|mini[\s-]|e-?)?(atx|itx)(\s3\.\d)?(?=\s|$)(\s(mid|full|mini)[\s-]tower|\sdesktop)?/gi, /\s(black|white|silver|gr[ae]y|air|fluid dynamic bearing)(?=\s|$)/gi, /\s\/(?=\s|$)/g,
]

/** Der Name für Suchen in Shops. Mit zu vielen Wörtern findet man dort nichts. */
export function suchname(p: Produkt): string {
  const name = `${p.hersteller} ${p.modell}`.trim()
  if (!ausDatenbank(p)) return name
  const kurz = BEIWERK.reduce((x, muster) => x.replace(muster, ''), name.replace(' …', '')).replace(/\s+/g, ' ').trim()
  return kurz.length > p.hersteller.length + 2 ? kurz : name
}
