import type { Kategorie } from '../../src/logik/modell'
import { deute } from './deute.ts'
import type { Eintrag } from './liste.ts'

/** Ein Teil aus daten/opendb, so weit wir es hier brauchen */
export type Suchteil = { id: string; hersteller: string; modell: string; farbe: string | null; daten: Record<string, unknown> }

/**
 * Sucht zu Teilen aus der großen Teileliste genau dasselbe Teil im Shop. Artikelnummern gibt es in der Liste keine, es
 * bleibt nur der Name. Lieber kein Treffer als ein falscher: Beide Namen müssen dieselben Wörter enthalten, erst
 * danach werden Beschreibungen wie "Mid Tower" abgezogen.
 */

const FARBEN: Record<string, string> = {
  schwarz: 'schwarz', black: 'schwarz', weiß: 'weiß', weiss: 'weiß', white: 'weiß', silber: 'silber', silver: 'silber', grau: 'grau', gray: 'grau', grey: 'grau', graphit: 'grau', graphite: 'grau',
  rot: 'rot', red: 'rot', blau: 'blau', blue: 'blau', grün: 'grün', green: 'grün', rosa: 'rosa', pink: 'rosa', lila: 'lila', purple: 'lila', gelb: 'gelb', yellow: 'gelb', orange: 'orange', beige: 'beige', braun: 'braun', brown: 'braun',
}

/** Beschreibungen aus mehreren Wörtern. Einzeln gehören `mini`, `plus` oder `3` oft zum Modell: Meshify 2 und Meshify 3. */
const BESCHREIBUNG = new RegExp([
  '(micro|mini|flex|e)[- ]?atx', 'mini[- ]?[id]tx', '(micro|mini|mid|midi|full)[- ]?tower', 'atx ?\\d\\.\\d', 'tempered glass( x ?\\d)?',
  '80 ?(plus|\\+)( (bronze|silver|gold|platinum|titanium))?', 'm\\.2([- ]22\\d\\d)?', 'pcie( gen ?\\d(\\.\\d)?| ?\\d\\.\\d)( ?x ?\\d+)?', 'gen ?\\d ?x ?\\d', 'sata( iii)?( 6 ?gb/?s)?', 'full hd',
].map((p) => `(?<![\\p{L}\\d])${p}(?![\\p{L}\\d])`).join('|'), 'gu')

/** Wörter, die nur sagen, was für ein Ding es ist. `air` steht bei Kühlern dabei, aber nicht bei Gehäusen: Dort ist es ein Modell. */
const IMMER = 'with w and mit inkl the for für edition version boxed retail new neu cm zoll inch in'
const FUELLUNG: Partial<Record<Kategorie, string>> = {
  cpu: 'processor prozessor core desktop ghz',
  grafikkarte: 'geforce radeon arc nvidia amd intel graphics card video gddr5 gddr6 gddr6x gddr7 pcie',
  mainboard: 'atx itx matx eatx motherboard mainboard ddr4 ddr5 am4 am5 lga1700 lga1851 lga1200',
  ssd: 'ssd internal intern 2280 pcie nvme sata x4 2.5 solid state drive',
  netzteil: 'atx power supply psu certified bronze silver gold platinum titanium fully semi non modular sfx netzteil',
  gehaeuse: 'atx itx matx eatx tower desktop case computer tempered glass side panel window windowed acrylic seitenteil aus tg gehäuse',
  monitor: 'monitor gaming display led lcd ips va tn oled qd-oled qd hd fhd qhd wqhd uhd 4k 1080p 1440p 2160p hz ultrawide curved',
  kuehler: 'cpu cooler air liquid water aio cooling fluid dynamic bearing processor kühler wasserkühlung cfm',
  festplatte: 'hdd hard drive internal intern desktop nas sata festplatte 7200rpm 5400rpm 7200 5400 rpm cmr',
  headset: 'gaming headset headphones headphone over ear on wired kopfhörer stereo',
  maus: 'gaming mouse optical laser wired maus',
  tastatur: 'gaming keyboard mechanical membrane wired rgb tastatur de qwertz layout',
  mikrofon: 'microphone mic usb condenser dynamic mikrofon',
  webcam: 'webcam web camera kamera hd 1080p',
}

const fuellung = (kategorie: Kategorie) => new Set(`${IMMER} ${FUELLUNG[kategorie] ?? ''}`.split(' '))

const woerter = (text: string): string[] =>
  text.toLowerCase().replace(/[®™]/g, '').replace(/(\d),(\d)/g, '$1.$2').replace(BESCHREIBUNG, ' ').replace(/(\d)\s+(gb|tb|w|mm|hz)\b/g, '$1$2').replace(/(\d)\s*watt\b/g, '$1w').match(/[\p{L}\d]+(?:\.\d+)?\+?/gu) ?? []
const firma = (name: string) => name.toLowerCase().replace(/[^\p{L}\d]/gu, '').replace(/^wd$/, 'westerndigital').replace(/^(logitech|corsair)g(aming)?$/, '$1')

type Name = { alle: Set<string>; kern: Set<string>; farben: Set<string> }
function zerlege(name: string, mehr: string, nebensache: Set<string>): Name {
  const roh = woerter(name)
  const alles = [...roh, ...woerter(mehr)]
  const ohneFarbe = (w: string) => !(w in FARBEN)
  return {
    alle: new Set(alles.filter(ohneFarbe)),
    kern: new Set(roh.filter((w) => ohneFarbe(w) && !nebensache.has(w))),
    farben: new Set(alles.flatMap((w) => FARBEN[w] ?? [])),
  }
}

/** Steckt der Kern des einen Namens ganz im anderen, und umgekehrt? */
function dasselbe(a: Name, b: Name): boolean {
  if (a.kern.size === 0 || b.kern.size === 0) return false
  return [...a.kern].every((w) => b.alle.has(w)) && [...b.kern].every((w) => a.alle.has(w))
}

/** Die weiße Ausführung kostet oft mehr. Nennt der Shop keine Farbe, ist es die gewöhnliche, also schwarz. */
function farbePasst(meine: Set<string>, imShop: Set<string>): boolean {
  if (meine.size === 0) return true
  return [...meine].every((f) => (imShop.size === 0 ? f === 'schwarz' : imShop.has(f)))
}

/** Kennen beide Seiten ein Merkmal, muss es stimmen. Beim RAM eines Mainboards reicht auch nicht, dass der Shop es verschweigt. */
function widerspricht(daten: Record<string, unknown>, kategorie: Kategorie, e: Eintrag): boolean {
  return Object.entries(deute(kategorie, e) ?? {}).some(([feld, neu]) => {
    const mein = daten[feld]
    if (mein === null || mein === undefined) return false
    if (neu === null) return feld === 'ramTyp'
    return typeof mein === 'number' && typeof neu === 'number' ? Math.abs(mein - neu) > mein * 0.1 : mein !== neu
  })
}

export function genaueTreffer(kategorie: Kategorie, teile: Suchteil[], angebote: Eintrag[]): Map<string, Eintrag> {
  const nebensache = fuellung(kategorie)
  const jeFirma = Map.groupBy(angebote.map((e) => ({ e, name: zerlege(e.name, e.zusatz, nebensache) })), ({ e }) => firma(e.hersteller))
  const treffer = new Map<string, Eintrag>()
  for (const t of teile) {
    const meiner = zerlege(t.modell, t.farbe ?? '', nebensache)
    const passend = (jeFirma.get(firma(t.hersteller)) ?? []).filter(({ e, name }) => dasselbe(meiner, name) && farbePasst(meiner.farben, name.farben) && !widerspricht(t.daten, kategorie, e))
    if (passend.length === 0) continue
    treffer.set(t.id, passend.map(({ e }) => e).reduce((x, y) => (y.cent < x.cent ? y : x)))
  }
  return treffer
}
