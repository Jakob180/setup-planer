/**
 * Merkmale, die nur im Namen stehen. Die Teilesuche und die Shopseiten werden damit auf dieselbe Weise gelesen.
 * Das läuft auch direkt in Node (werkzeuge/markt), deshalb importiert diese Datei nichts.
 */

/** "B550M", "B550-F" und "AMD B550" sind derselbe Chipsatz, B650E ist ein eigener. */
export function chipsatzAus(name: string): string | null {
  const t = /\b([ABHXZ]\d{2,3})(E)?[MITSH]{0,2}\b/i.exec(name)
  return t ? `${t[1]}${t[2] ?? ''}`.toUpperCase() : null
}

/** "PCIe 4.0 x4", "PCIe Gen5" */
export function pcieAus(text: string): number | null {
  const t = /\bPCIe?\s*(?:Gen\s*)?([3-6])(?:\.0)?\b/i.exec(text)
  return t ? Number(t[1]) : null
}

const STUFEN = ['bronze', 'silver', 'gold', 'platinum', 'titanium']

/** 80 PLUS als Zahl: 0 ohne Zusatz, 5 für Titanium. `null`, wenn nichts davon dasteht. */
export function stufeAus(text: string): number | null {
  const t = /\b80\s?(?:plus|\+)(?:\s*(bronze|silver|silber|gold|platinum|platin|titanium|titan)\b)?/i.exec(text)
  if (!t) return null
  const art = t[1]?.toLowerCase().replace('silber', 'silver').replace(/^platin$/, 'platinum').replace(/^titan$/, 'titanium')
  return art ? STUFEN.indexOf(art) + 1 : 0
}
