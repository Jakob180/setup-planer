import { useId, useState, type ReactNode } from 'react'
import { GLOSSAR, type Begriffsname } from './glossar'

/** Ein Fachwort, das sich per Tippen oder Klick erklärt. Kein Hover, damit es am Handy gleich geht. */
export function Begriff({ name, children }: { name: Begriffsname; children?: ReactNode }) {
  const [offen, setzeOffen] = useState(false)
  const id = useId()
  const [titel, text] = GLOSSAR[name]
  return (
    <>
      <button type="button" className="begriff" aria-expanded={offen} aria-controls={id} onClick={() => setzeOffen(!offen)}>
        {children ?? titel}
      </button>
      <span id={id} role="note" className="erklaerung" hidden={!offen}>{text}</span>
    </>
  )
}
