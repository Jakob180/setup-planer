import { produktVon, type Welt } from '../empfehlung'
import { kostenVon } from '../kauf/kosten'
import { pruefe, regelnZu, type Ergebnis, type Pruefung, type Regel, type Teil } from '../kompatibilitaet'
import { ARMLEHNEN, ART_NAMEN, AUFLOESUNGEN, AUFLOESUNG_NAMEN, SYSTEM_NAMEN, WEBCAM_AUFLOESUNGEN, WEBCAM_NAMEN, speicherGroesse, zahl, type Kategorie, type Produkt, type Setup } from '../modell'
import { SSD_BAUFORM, kurzdaten } from './kurzdaten'
import { suchwoerter, suchziel, treffer, type Suchziel } from './suche'

export { kurzdaten } from './kurzdaten'

export type Kandidat = {
  produkt: Produkt
  /** Das schlechteste Ergebnis aller Regeln, die dieses Teil betreffen */
  urteil: Ergebnis
  /** Alles, was nicht "passt", mit Erklärung */
  hinweise: Pruefung[]
  /** Mehr- oder Minderpreis gegenüber dem jetzigen Teil. `null`, wenn der Preis fehlt. */
  unterschiedCent: number | null
  gewaehlt: boolean
  leistung: number | null
  suchziel: Suchziel
}

const SCHWERE: Ergebnis[] = ['ok', 'nicht-pruefbar', 'warnung', 'fehler']

/** Diese Regeln melden beim Prozessor nur, dass noch etwas fehlt. Beim Aussuchen ist das kein Gegenargument. */
const NOCH_OFFEN: { regel: Regel; fehlt: Kategorie }[] = [{ regel: 'kuehlung', fehlt: 'kuehler' }, { regel: 'bildausgabe', fehlt: 'grafikkarte' }]

/**
 * Alle Produkte einer Kategorie, jedes so geprüft, als säße es schon im Setup. `platz` ist die Position, die es
 * ersetzen würde. `weitere` sind Teile, die nicht im Katalog stehen, zum Beispiel aus der Datenbank.
 */
export function kandidaten(setup: Setup, welt: Welt, kategorie: Kategorie, platz?: string, weitere: Produkt[] = []): Kandidat[] {
  const jetzt = setup.positionen.find((p) => p.id === platz)
  const jetztProdukt = jetzt && produktVon(jetzt, welt)
  const menge = jetzt?.menge ?? 1
  const jetztCent = (jetzt && jetztProdukt && kostenVon(jetzt, jetztProdukt)) ?? 0
  const andere = setup.positionen.flatMap((p): Teil[] => {
    const produkt = p === jetzt ? null : produktVon(p, welt)
    return produkt ? [{ produkt, menge: p.menge }] : []
  })
  const egal = NOCH_OFFEN.filter((x) => kategorie === 'cpu' && !andere.some((t) => t.produkt.kategorie === x.fehlt)).map((x) => x.regel)
  const regeln = regelnZu([kategorie]).filter((r) => !egal.includes(r))

  return [...welt.katalog.filter((p) => p.kategorie === kategorie), ...weitere].map((produkt) => {
    const pruefungen = pruefe([...andere, { produkt, menge }], regeln)
    const hinweise = pruefungen.filter((p) => p.ergebnis !== 'ok').toSorted((x, y) => SCHWERE.indexOf(y.ergebnis) - SCHWERE.indexOf(x.ergebnis))
    return {
      produkt,
      urteil: hinweise[0]?.ergebnis ?? 'ok',
      hinweise,
      unterschiedCent: produkt.preis ? produkt.preis.cent * menge - jetztCent : null,
      gewaehlt: jetztProdukt?.id === produkt.id,
      leistung: leistung(produkt, setup, welt),
      suchziel: suchziel(`${produkt.hersteller} ${produkt.modell} ${kurzdaten(produkt)} ${produkt.farbe ?? ''}`),
    }
  })
}

/** Eine Zahl, nach der sich Teile derselben Kategorie ordnen lassen. Sie wird nie angezeigt. */
function leistung(p: Produkt, setup: Setup, { fps }: Welt): number | null {
  switch (p.kategorie) {
    case 'cpu': return fps.prozessoren.find((x) => x.chip === p.daten.chip)?.index ?? null
    case 'grafikkarte': return fps.karten.find((x) => x.chip === p.daten.chip)?.[setup.gaming?.aufloesung ?? 'fhd'] ?? null
    case 'ram': return p.daten.gbGesamt
    case 'ssd': return p.daten.gb
    case 'netzteil': return p.daten.watt
    case 'kuehler': return p.daten.maxTdpW
    case 'monitor': return p.daten.hz
    case 'festplatte': return p.daten.gb
    case 'lautsprecher': return p.daten.watt
    case 'licht': return p.daten.lumen
    default: return null
  }
}

/* ---------- Filter ---------- */

const jaNein = { true: 'Ja', false: 'Nein' }
type Feld = { feld: string; name: string; text?: (wert: string) => string; reihenfolge?: readonly string[] }
const ALLGEMEIN: Feld[] = [{ feld: 'hersteller', name: 'Hersteller' }, { feld: 'farbe', name: 'Farbe', text: (w) => w[0]!.toUpperCase() + w.slice(1) }]
const art = (k: keyof typeof ART_NAMEN): Feld => ({ feld: 'art', name: 'Art', text: (w) => (ART_NAMEN[k] as Record<string, string>)[w]! })
const FELDER: Partial<Record<Kategorie, Feld[]>> = {
  cpu: [{ feld: 'sockel', name: 'Sockel' }, { feld: 'kerne', name: 'Kerne' }],
  mainboard: [{ feld: 'sockel', name: 'Sockel' }, { feld: 'ramTyp', name: 'Arbeitsspeicher' }, { feld: 'format', name: 'Format' }, { feld: 'wlan', name: 'WLAN', text: (w) => jaNein[w as 'true'] }],
  ram: [{ feld: 'typ', name: 'Typ' }, { feld: 'gbGesamt', name: 'Größe', text: (w) => `${w} GB` }],
  grafikkarte: [{ feld: 'vramGb', name: 'Grafikspeicher', text: (w) => `${w} GB` }],
  ssd: [{ feld: 'gb', name: 'Größe', text: (w) => speicherGroesse(Number(w)) }, { feld: 'anschluss', name: 'Bauform', text: (w) => SSD_BAUFORM[w as 'sata'] }],
  netzteil: [{ feld: 'watt', name: 'Leistung', text: (w) => `${w} W` }, { feld: 'format', name: 'Format' }],
  gehaeuse: [{ feld: 'mainboardFormat', name: 'Mainboard bis' }],
  monitor: [
    { feld: 'aufloesung', name: 'Auflösung', text: (w) => AUFLOESUNG_NAMEN[w as 'fhd'], reihenfolge: AUFLOESUNGEN },
    { feld: 'zoll', name: 'Größe', text: (w) => `${zahl(Number(w))} Zoll` }, { feld: 'hz', name: 'Hertz', text: (w) => `${w} Hz` },
  ],
  tastatur: [{ feld: 'verbindung', name: 'Verbindung', text: (w) => (w === 'kabel' ? 'Kabel' : 'Kabellos') }],
  maus: [{ feld: 'verbindung', name: 'Verbindung', text: (w) => (w === 'kabel' ? 'Kabel' : 'Kabellos') }],
  laptop: [
    { feld: 'zoll', name: 'Größe', text: (w) => `${zahl(Number(w))} Zoll` }, { feld: 'ramGb', name: 'Arbeitsspeicher', text: (w) => `${w} GB` },
    { feld: 'ssdGb', name: 'SSD', text: (w) => speicherGroesse(Number(w)) }, { feld: 'vramGb', name: 'Grafikspeicher', text: (w) => (w === '0' ? 'Keine eigene Grafikkarte' : `${w} GB`) },
    { feld: 'system', name: 'Betriebssystem', text: (w) => (w === 'ohne' ? 'Keines' : SYSTEM_NAMEN[w as 'windows']) },
  ],
  nas: [{ feld: 'schaechte', name: 'Platz für Festplatten' }, { feld: 'ramGb', name: 'Arbeitsspeicher', text: (w) => `${w} GB` }],
  festplatte: [{ feld: 'gb', name: 'Größe', text: (w) => speicherGroesse(Number(w)) }, { feld: 'dauerbetrieb', name: 'Für Dauerbetrieb', text: (w) => jaNein[w as 'true'] }],
  mikrofon: [{ feld: 'anschluss', name: 'Anschluss', text: (w) => w.toUpperCase() }],
  webcam: [{ feld: 'aufloesung', name: 'Auflösung', text: (w) => WEBCAM_NAMEN[w as 'hd'], reihenfolge: WEBCAM_AUFLOESUNGEN }, { feld: 'mikrofon', name: 'Mikrofon', text: (w) => jaNein[w as 'true'] }],
  tisch: [{ feld: 'breiteCm', name: 'Breite', text: (w) => `${w} cm` }, { feld: 'stehhoehe', name: 'Zum Stehen', text: (w) => jaNein[w as 'true'] }],
  stuhl: [
    { feld: 'lordose', name: 'Rückenstütze', text: (w) => jaNein[w as 'true'] },
    { feld: 'armlehnen', name: 'Armlehnen', text: (w) => ({ ohne: 'Keine', fest: 'Fest', verstellbar: 'Verstellbar' })[w]!, reihenfolge: ARMLEHNEN },
  ],
  licht: [art('licht')],
  netzwerk: [art('netzwerk'), { feld: 'wlanStandard', name: 'WLAN', text: (w) => `WLAN ${w}` }],
  tasche: [art('tasche'), { feld: 'maxZoll', name: 'Bis Laptopgröße', text: (w) => `${zahl(Number(w))} Zoll` }],
  kabel: [art('kabel'), { feld: 'laengeCm', name: 'Länge', text: (w) => `${zahl(Number(w) / 100)} m` }],
  zubehoer: [art('zubehoer')],
}

const UNBEKANNT = ''
/** Der Wert als Text, damit er in ein Auswahlfeld passt. Leer heißt: nicht angegeben. */
function wertVon(p: Produkt, feld: string): string {
  const wert = feld === 'hersteller' || feld === 'farbe' ? p[feld] : (p.daten as Record<string, unknown>)[feld]
  return wert === null || wert === undefined ? UNBEKANNT : String(wert)
}

export type Merkmal = { feld: string; name: string; werte: { wert: string; text: string; anzahl: number }[] }

/** Wonach sich diese Liste filtern lässt. Hat ein Merkmal nur einen Wert, hilft es niemandem und fehlt. */
export function merkmale(liste: Kandidat[]): Merkmal[] {
  const kategorie = liste[0]?.produkt.kategorie
  if (!kategorie) return []
  return [...(FELDER[kategorie] ?? []), ...ALLGEMEIN].flatMap(({ feld, name, text = (w) => w, reihenfolge }) => {
    const gruppen = new Map<string, number>()
    for (const { produkt } of liste) gruppen.set(wertVon(produkt, feld), (gruppen.get(wertVon(produkt, feld)) ?? 0) + 1)
    if (gruppen.size < 2) return []
    const rang = (w: string) => (w === UNBEKANNT ? Infinity : (reihenfolge?.indexOf(w) ?? 0))
    const werte = [...gruppen.keys()]
      .toSorted((x, y) => rang(x) - rang(y) || x.localeCompare(y, 'de', { numeric: true }))
      .map((wert) => ({ wert, text: wert === UNBEKANNT ? 'Nicht angegeben' : text(wert), anzahl: gruppen.get(wert)! }))
    return [{ feld, name, werte }]
  })
}

export const SORTIERUNGEN = ['preis-auf', 'preis-ab', 'leistung', 'name'] as const
export type Sortierung = (typeof SORTIERUNGEN)[number]
export const sortierungen = (liste: Kandidat[]) => SORTIERUNGEN.filter((s) => s !== 'leistung' || liste.some((k) => k.leistung !== null))

export type Filter = {
  suche: string
  nurPassendes: boolean
  hoechstCent: number | null
  /** Feld → gewünschter Wert, z. B. `{ sockel: 'AM5' }` */
  merkmale: Record<string, string>
  sortierung: Sortierung
}
export const leererFilter: Filter = { suche: '', nurPassendes: true, hoechstCent: null, merkmale: {}, sortierung: 'preis-auf' }

const preis = (k: Kandidat) => k.produkt.preis?.cent ?? null
/** Einmal angelegt, sonst dauert das Ordnen bei Tausenden Namen spürbar. */
const alphabet = new Intl.Collator('de', { numeric: true })
const name = (k: Kandidat) => `${k.produkt.hersteller} ${k.produkt.modell}`
/** Ordnet Zahlen, Unbekanntes kommt immer ans Ende. */
const nach = (wert: (k: Kandidat) => number | null, richtung: 1 | -1) => (x: Kandidat, y: Kandidat) => {
  const [a, b] = [wert(x), wert(y)]
  return a === null || b === null ? Number(a === null) - Number(b === null) : (a - b) * richtung
}
const ORDNUNG: Record<Sortierung, (x: Kandidat, y: Kandidat) => number> = {
  'preis-auf': nach(preis, 1), 'preis-ab': nach(preis, -1), leistung: nach((k) => k.leistung, -1), name: () => 0,
}

export function filtere(liste: Kandidat[], f: Filter): Kandidat[] {
  const woerter = suchwoerter(f.suche)
  const genau = new Map(liste.map((k) => [k, treffer(woerter, k.suchziel)]))
  return liste
    .filter((k) => genau.get(k) !== null)
    .filter((k) => !f.nurPassendes || k.urteil !== 'fehler')
    .filter((k) => f.hoechstCent === null || (k.produkt.preis && k.produkt.preis.cent <= f.hoechstCent))
    .filter((k) => Object.entries(f.merkmale).every(([feld, wert]) => wertVon(k.produkt, feld) === wert))
    .toSorted((x, y) => ORDNUNG[f.sortierung](x, y) || genau.get(y)! - genau.get(x)! || alphabet.compare(name(x), name(y)))
}
