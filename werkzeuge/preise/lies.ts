/** Was heute auf der Produktseite steht. `lieferbar` ist `null`, wenn der Shop dazu nichts sagt. */
export type Gelesen = { cent: number; lieferbar: boolean | null }

type Eintrag = Record<string, unknown>

const LIEFERBAR = /(InStock|LimitedAvailability|OnlineOnly)$/

const liste = (x: unknown): Eintrag[] => (Array.isArray(x) ? x : [x]).filter((e): e is Eintrag => typeof e === 'object' && e !== null)

/** Die Artikelnummer ist die letzte längere Zahl in der Adresse. Microsoft hat keine. */
export const artikelnummer = (adresse: string) => new URL(adresse).pathname.match(/\d{5,}/g)?.at(-1) ?? null

/** Shops schreiben ihre Angebote für Suchmaschinen als schema.org-Daten in die Seite. */
function schemaDaten(html: string): Eintrag[] {
  return [...html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)].flatMap((m) => {
    try {
      return liste(JSON.parse(m[1]!)).flatMap((e) => [e, ...liste(e['@graph'])])
    } catch {
      return []
    }
  })
}

function cent(preis: unknown): number | null {
  const text = String(preis)
  return /^\d+(\.\d{1,2})?$/.test(text) && Number(text) > 0 ? Math.round(Number(text) * 100) : null
}

/** Der günstigste Neupreis in Euro. `null`, wenn die Seite das gesuchte Produkt nicht eindeutig anbietet. */
export function liesPreis(html: string, adresse: string): Gelesen | null {
  const angebote = schemaDaten(html)
    .filter((e) => e['@type'] === 'Product')
    .flatMap((e) => liste(e.offers).flatMap((o) => (o.offers ? liste(o.offers) : [o])))
    .filter((o) => (o.priceCurrency ?? o.currency) === 'EUR')
    .filter((o) => !o.itemCondition || String(o.itemCondition).endsWith('NewCondition'))
    .filter((o) => typeof o.url !== 'string' || artikelnummer(new URL(o.url, adresse).href) === artikelnummer(adresse))
    .flatMap((o) => {
      const c = cent(o.price)
      return c === null ? [] : [{ cent: c, status: typeof o.availability === 'string' ? o.availability : null }]
    })
  if (angebote.length === 0) return null
  const guenstigster = Math.min(...angebote.map((a) => a.cent))
  const status = angebote.flatMap((a) => (a.cent === guenstigster && a.status !== null ? [a.status] : []))
  return { cent: guenstigster, lieferbar: status.length > 0 ? status.some((s) => LIEFERBAR.test(s)) : null }
}
