/** Ein Angebot, so wie es auf einer Übersichtsseite von Alternate steht */
export type Eintrag = {
  nr: string
  hersteller: string
  /** Ohne Hersteller und Art: "GeForce RTX 5070 DUAL OC" */
  name: string
  /** "Grafikkarte", "Tower-Gehäuse" */
  art: string
  /** Die zweite Zeile: Farbe, Ausführung, Anschlüsse */
  zusatz: string
  /** Die Eckdaten darunter, z. B. "Sockel" → "AM4" */
  daten: Record<string, string>
  cent: number
  sofort: boolean
  gebraucht: boolean
}

const ZEICHEN: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', shy: '', reg: '®', trade: '™' }

/** HTML zu Text: Tags weg, Zeichen ausgeschrieben, unsichtbare Trennstriche und Markenzeichen entfernt */
export const alsText = (html: string) =>
  html.replace(/<[^>]+>/g, ' ')
    .replace(/&(?:#(\d+)|#x([0-9a-f]+)|([a-z]+));/gi, (ganz, dez?: string, hex?: string, name?: string) => (name ? (ZEICHEN[name.toLowerCase()] ?? ganz) : String.fromCodePoint(dez ? Number(dez) : parseInt(hex!, 16))))
    .replace(/[­®™]/g, '').replace(/\s+/g, ' ').trim()

/** "€ 1.580,00" */
function cent(text: string): number | null {
  const t = /€\s*(\d{1,3}(?:\.\d{3})*|\d+),(\d{2})/.exec(text)
  return t ? Number(t[1]!.replaceAll('.', '')) * 100 + Number(t[2]) : null
}

export function liesListe(html: string): Eintrag[] {
  return [...html.matchAll(/<a href="[^"]*\/html\/product\/(\d+)" class="card[^"]*\bproductBox\b[^"]*"[^>]*>([\s\S]*?)<\/a>/g)].flatMap(([, nr, kasten]) => {
    const teil = (klasse: string) => new RegExp(`class="${klasse}\\b[^"]*"[^>]*>([\\s\\S]*?)</(?:div|span)>(?!\\s*[^<\\s])`).exec(kasten!)?.[1] ?? ''
    const titel = /class="product-name\s[^"]*"[^>]*>\s*<span>([\s\S]*?)<\/span>([\s\S]*?)<\/div>/.exec(kasten!)
    // Bei Aktionen steht der alte Preis davor, es gilt der letzte.
    const preis = [...kasten!.matchAll(/class="price\b[^"]*">([^<]*)/g)].map((m) => cent(alsText(m[1]!))).findLast((c) => c !== null)
    if (!titel || !preis) return []
    const voll = alsText(titel[2]!)
    const komma = voll.lastIndexOf(',')
    return [{
      nr: nr!, hersteller: alsText(titel[1]!),
      name: (komma < 0 ? voll : voll.slice(0, komma)).trim(), art: komma < 0 ? '' : voll.slice(komma + 1).trim(),
      zusatz: alsText(teil('product-name-sub')),
      daten: Object.fromEntries([...kasten!.matchAll(/<li>([\s\S]*?)<\/li>/g)].map((m) => alsText(m[1]!)).filter((z) => z.includes(':')).map((z) => [z.slice(0, z.indexOf(':')).trim(), z.slice(z.indexOf(':') + 1).trim()])),
      cent: preis, sofort: /availability-GREEN/.test(kasten!), gebraucht: /refurbished|generalüberholt|b-ware|gebraucht/i.test(alsText(kasten!)),
    }]
  })
}

/** Wie viele Seiten die Abteilung hat, steht unten in der Blätterleiste. */
export const seitenZahl = (html: string) => Math.max(1, ...[...html.matchAll(/[?&;]page=(\d+)/g)].map((m) => Number(m[1])))
