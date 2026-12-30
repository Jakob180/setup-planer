/**
 * Darf ein beliebiges Programm diese Seite abrufen? Es zählen nur die Regeln für alle (`User-agent: *`).
 * Wie im Standard (RFC 9309) gewinnt die längste passende Regel, bei gleicher Länge die Erlaubnis.
 */
export function darfAbrufen(robots: string, pfad: string): boolean {
  let fuerAlle = false
  let kopf = false
  let beste = { laenge: -1, erlaubt: true }
  for (const zeile of robots.split(/\r?\n/)) {
    const [, name, wert] = /^\s*([a-z-]+)\s*:\s*([^#]*?)\s*(?:#.*)?$/i.exec(zeile) ?? []
    if (name === undefined || wert === undefined) continue
    const feld = name.toLowerCase()
    if (feld === 'user-agent') {
      // Mehrere Namen untereinander teilen sich die folgenden Regeln.
      fuerAlle = (kopf && fuerAlle) || wert === '*'
      kopf = true
      continue
    }
    if (feld !== 'allow' && feld !== 'disallow') continue
    kopf = false
    if (!fuerAlle || wert === '' || !passt(wert, pfad)) continue
    const erlaubt = feld === 'allow'
    if (wert.length > beste.laenge || (wert.length === beste.laenge && erlaubt)) beste = { laenge: wert.length, erlaubt }
  }
  return beste.erlaubt
}

function passt(regel: string, pfad: string): boolean {
  const ende = regel.endsWith('$')
  const teile = (ende ? regel.slice(0, -1) : regel).split('*').map((t) => t.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
  return new RegExp(`^${teile.join('.*')}${ende ? '$' : ''}`).test(pfad)
}
