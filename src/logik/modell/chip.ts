/**
 * Macht aus dem Namen eines Prozessors einen Schlüssel, der bei jeder Schreibweise gleich ist:
 * "AMD Ryzen 5 5600X", "ryzen 5600x" und "Ryzen 5 5600 X (Boxed)" ergeben "ryzen-5600x".
 *
 * Bei Intel fällt das F weg: Es sagt nur, dass die Grafikeinheit fehlt. Alle übrigen Zusätze bleiben,
 * auch T und KS, denn die takten anders. Unbekannte Zusätze wie bei Laptops (H, U, HS) ergeben `null`.
 *
 * Die Teile-Datenbank wird mit derselben Regel übersetzt. Das läuft direkt in Node, deshalb importiert diese Datei nichts.
 */
export function prozessorSchluessel(name: string): string | null {
  const amd = /\bryzen(?:\s+[3579])?[\s-]+(\d{4})(?:\s?(x3d|xt|x|gt|ge|g|f|t)\b|(?![a-z0-9]))/i.exec(name)
  if (amd) return `ryzen-${amd[1]}${amd[2]?.toLowerCase() ?? ''}`
  const ultra = /\bultra\s+[579]\s+(\d{3})(kf|k|f|t)?\b(\s+plus\b)?/i.exec(name)
  if (ultra) return `ultra-${ultra[1]}${ohneF(ultra[2])}${ultra[3] ? '-plus' : ''}`
  const intel = /\bi[3579][\s-]+(\d{4,5})(?:\s?(kf|ks|k|f|te|t)\b|(?![a-z0-9]))/i.exec(name)
  return intel ? `core-${intel[1]}${ohneF(intel[2])}` : null
}

const ohneF = (zusatz = '') => zusatz.toLowerCase().replace('f', '')
