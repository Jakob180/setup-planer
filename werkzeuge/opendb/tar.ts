import { gunzipSync } from 'node:zlib'

/** Liest ein .tar.gz ohne Zusatzpaket. Ordner und Verweise werden übersprungen. */
export function* leseTar(gepackt: Uint8Array): Generator<{ name: string; inhalt: Buffer }> {
  const tar = gunzipSync(gepackt)
  const text = (von: number, laenge: number) => tar.toString('utf8', von, von + laenge).split('\0')[0]!
  let langerName: string | undefined
  for (let ort = 0; ort + 512 <= tar.length && tar[ort] !== 0;) {
    const groesse = Number.parseInt(text(ort + 124, 12).trim() || '0', 8)
    const typ = String.fromCharCode(tar[ort + 156]!)
    const vorne = text(ort + 345, 155)
    const inhalt = tar.subarray(ort + 512, ort + 512 + groesse)
    // Namen über 100 Zeichen stehen in einem eigenen Eintrag davor.
    if (typ === 'x') langerName = /^\d+ path=(.*)$/m.exec(inhalt.toString())?.[1]
    else if (typ !== 'g') {
      const name = langerName ?? (vorne ? `${vorne}/` : '') + text(ort, 100)
      langerName = undefined
      if (typ === '0' || typ === '\0') yield { name, inhalt }
    }
    ort += 512 + Math.ceil(groesse / 512) * 512
  }
}
