/** Packt Text so, dass er in eine Adresse passt. Läuft im Browser, es wird nichts hochgeladen. */

/** So viele Bytes darf ein Link ausgepackt höchstens ergeben. Ein volles Setup hat rund 6.000. */
const HOECHSTENS = 200_000

const alsBase64 = (bytes: Uint8Array) =>
  btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
const ausBase64 = (text: string) => Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), (z) => z.charCodeAt(0))

async function durch(bytes: Uint8Array<ArrayBuffer>, umwandler: CompressionStream | DecompressionStream): Promise<Uint8Array> {
  const schreiber = umwandler.writable.getWriter()
  // Fehler kommen beim Lesen noch einmal an, dort werden sie behandelt.
  schreiber.write(bytes).catch(() => {})
  schreiber.close().catch(() => {})
  const leser = umwandler.readable.getReader()
  const stuecke: Uint8Array[] = []
  let laenge = 0
  for (;;) {
    const { done, value } = await leser.read()
    if (done) break
    stuecke.push(value)
    laenge += value.length
    if (laenge > HOECHSTENS) {
      leser.cancel().catch(() => {})
      throw new Error('Zu groß')
    }
  }
  const alles = new Uint8Array(laenge)
  let stelle = 0
  for (const s of stuecke) {
    alles.set(s, stelle)
    stelle += s.length
  }
  return alles
}

/**
 * Das letzte Zeichen sagt, wie gepackt ist: 1 mit deflate, 0 gar nicht, für ältere Browser. Es steht am Ende, weil
 * Messenger ein "-" oder "_" am Schluss einer Adresse nicht mitverlinken und so auch auffällt, wenn etwas fehlt.
 */
export async function packe(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text)
  try {
    return `${alsBase64(await durch(bytes, new CompressionStream('deflate-raw')))}1`
  } catch {
    return `${alsBase64(bytes)}0`
  }
}

/** `null`, wenn der Code abgeschnitten, verändert oder zu groß ist */
export async function entpacke(code: string): Promise<string | null> {
  if (!/.[01]$/.test(code) || code.length > HOECHSTENS) return null
  try {
    const bytes = ausBase64(code.slice(0, -1))
    return new TextDecoder('utf-8', { fatal: true }).decode(code.endsWith('1') ? await durch(bytes, new DecompressionStream('deflate-raw')) : bytes)
  } catch {
    return null
  }
}
