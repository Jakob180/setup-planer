import { useEffect, useId, useState, type ReactNode } from 'react'
import { leseEuro } from '../logik/modell'
import { alsBetrag } from './format'

/**
 * Ein Eurobetrag, der beim Verlassen des Feldes oder mit Enter gilt. So springt nichts, während man noch tippt.
 * Leer heißt "keine Angabe". Mit `nullErlaubt` ist auch 0 ein Betrag, zum Beispiel für ein wertloses Teil.
 */
export function BetragFeld({ label, wert, onChange, nullErlaubt = false, platzhalter }: {
  label: ReactNode; wert: number | null; onChange: (cent: number | null) => void; nullErlaubt?: boolean; platzhalter?: string
}) {
  const [text, setzeText] = useState(alsBetrag(wert))
  const [falsch, setzeFalsch] = useState(false)
  const id = useId()
  useEffect(() => {
    setzeText(alsBetrag(wert))
    setzeFalsch(false)
  }, [wert])

  function uebernimm() {
    const leer = text.trim() === ''
    const cent = leer ? null : nullErlaubt && /^\s*0+([.,]0+)?\s*€?\s*$/.test(text) ? 0 : leseEuro(text)
    if (!leer && cent === null) return setzeFalsch(true)
    setzeFalsch(false)
    if (cent !== wert) onChange(cent)
    else setzeText(alsBetrag(wert))
  }

  return (
    <div className="betragfeld">
      <label htmlFor={id}>{label}</label>
      <span className="mit-einheit">
        <input
          id={id} inputMode="decimal" autoComplete="off" placeholder={platzhalter} value={text} aria-invalid={falsch} aria-describedby={falsch ? `${id}-f` : undefined}
          onChange={(e) => setzeText(e.target.value)} onBlur={uebernimm} onKeyDown={(e) => e.key === 'Enter' && uebernimm()}
        /> €
      </span>
      {falsch && <p id={`${id}-f`} className="fehler-text" role="alert">Trag einen Betrag ein, zum Beispiel 49,90.</p>}
    </div>
  )
}
