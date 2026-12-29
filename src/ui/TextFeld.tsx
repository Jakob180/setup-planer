import { useEffect, useId, useState } from 'react'
import { istDatum } from '../logik/kauf'

/** Text oder Datum. Gilt wie bei `BetragFeld` erst beim Verlassen des Feldes, leer heißt "keine Angabe". */
export function TextFeld({ label, art, wert, onChange, laenge = 100 }: {
  label: string; art: 'text' | 'datum' | 'mehrzeilig'; wert: string | null; onChange: (neu: string | null) => void; laenge?: number
}) {
  const [text, setzeText] = useState(wert ?? '')
  const [falsch, setzeFalsch] = useState(false)
  const id = useId()
  useEffect(() => {
    setzeText(wert ?? '')
    setzeFalsch(false)
  }, [wert])

  function uebernimm(feld: HTMLInputElement | HTMLTextAreaElement) {
    const neu = text.trim() || null
    // Ein halb ausgefülltes Datumsfeld meldet sich leer, weiß aber selbst, dass etwas nicht stimmt.
    if (art === 'datum' && (neu ? !istDatum(neu) : feld.validity.badInput)) return setzeFalsch(true)
    setzeFalsch(false)
    setzeText(neu ?? '')
    if (neu !== wert) onChange(neu)
  }

  const gemeinsam = {
    id, value: text, 'aria-invalid': falsch, 'aria-describedby': falsch ? `${id}-f` : undefined,
    onChange: (e: { target: { value: string } }) => setzeText(e.target.value),
    onBlur: (e: { currentTarget: HTMLInputElement | HTMLTextAreaElement }) => uebernimm(e.currentTarget),
  }
  return (
    <div className="textfeld">
      <label htmlFor={id}>{label}</label>
      {art === 'mehrzeilig'
        ? <textarea {...gemeinsam} rows={3} maxLength={laenge} />
        : <input {...gemeinsam} type={art === 'datum' ? 'date' : 'text'} autoComplete="off" maxLength={art === 'text' ? laenge : undefined} onKeyDown={(e) => e.key === 'Enter' && uebernimm(e.currentTarget)} />}
      {falsch && <p id={`${id}-f`} className="fehler-text" role="alert">Trag ein vollständiges Datum ein.</p>}
    </div>
  )
}
