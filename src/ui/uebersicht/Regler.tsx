import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react'
import { setzeBudget } from '../../logik/bauen'
import { fuerBudget } from '../../logik/empfehlung'
import type { Kaufstand } from '../../logik/kauf'
import { euro, type Setup } from '../../logik/modell'
import { vorschau } from '../zeiger'
import { welt } from '../zustand'

/** Weiter unten gibt es keinen brauchbaren PC, weiter oben nur noch wenige Teile im Katalog. */
const [MIN, MAX, SCHRITT] = [30000, 500000, 5000]
/** So lange nach dem letzten Tastendruck gilt der Wert. Sonst wäre jeder Druck ein eigener Schritt zum Rückgängigmachen. */
const RUHE_MS = 800

/**
 * Balken und Regler in einem: Die Füllung ist der Preis, der Griff das Budget. Beim Ziehen ändert sich nur die Bühne,
 * erst beim Loslassen gilt es.
 */
export function Regler({ plan, preisCent, kauf, onFertig }: { plan: Setup; preisCent: number; kauf: Kaufstand; onFertig: (cent: number) => void }) {
  const budget = plan.budgetCent ?? 0
  const [zieht, setzeZieht] = useState<number | null>(null)
  const feld = useRef<HTMLInputElement>(null)
  const uhr = useRef<ReturnType<typeof setTimeout>>(undefined)
  const mitTaste = useRef(false)
  const bis = Math.max(MAX, Math.ceil(budget / 100000) * 100000)
  const breite = (cent: number) => `${Math.min(100, (cent / bis) * 100)}%`
  // Beim Hin- und Herziehen kommt man oft an denselben Beträgen vorbei.
  const gerechnet = useMemo(() => {
    const schon = new Map<number, Setup>()
    return (cent: number) => {
      const neu = schon.get(cent) ?? fuerBudget(plan, cent, welt) ?? setzeBudget(plan, cent)
      schon.set(cent, neu)
      return neu
    }
  }, [plan])

  function ziehe(cent: number) {
    clearTimeout(uhr.current)
    setzeZieht(cent)
    // Erst den Griff bewegen, dann rechnen. Kommt schon der nächste Wert, fällt dieser aus.
    uhr.current = setTimeout(() => vorschau.setze({ zu: plan, setup: gerechnet(cent) }))
  }

  function fertig() {
    clearTimeout(uhr.current)
    if (zieht === null) return
    setzeZieht(null)
    if (zieht === budget) vorschau.setze(null)
    else onFertig(zieht)
  }
  const losgelassen = useEffectEvent(fertig)
  // Wer beim Scrollen über den Balken wischt, wollte nichts verstellen.
  const abgebrochen = useEffectEvent(() => {
    clearTimeout(uhr.current)
    setzeZieht(null)
    vorschau.setze(null)
  })
  // React meldet als "change" jede Bewegung, der Browser erst das Loslassen. Mit Tasten kommt es bei jedem Druck.
  useEffect(() => {
    const e = feld.current!
    let warte: ReturnType<typeof setTimeout>
    const beiAenderung = () => {
      if (!mitTaste.current) return losgelassen()
      clearTimeout(warte)
      warte = setTimeout(() => losgelassen(), RUHE_MS)
    }
    // Endet das Ziehen dort, wo es begonnen hat, meldet der Browser keine Änderung. Sonst ist sie bis dahin schon erledigt.
    const beiEnde = () => { warte = setTimeout(() => losgelassen()) }
    const beiAbbruch = () => abgebrochen()
    e.addEventListener('change', beiAenderung)
    e.addEventListener('pointerup', beiEnde)
    e.addEventListener('pointercancel', beiAbbruch)
    return () => {
      clearTimeout(warte)
      clearTimeout(uhr.current)
      vorschau.setze(null)
      e.removeEventListener('change', beiAenderung)
      e.removeEventListener('pointerup', beiEnde)
      e.removeEventListener('pointercancel', beiAbbruch)
    }
  }, [])

  const griff = zieht ?? budget
  return (
    <div className="regler">
      <div className={preisCent > griff ? 'anteil drueber' : 'anteil'} aria-hidden="true">
        {kauf.bezahltCent > 0 && <span className="bezahlt" style={{ width: breite(kauf.bezahltCent) }} />}
        {kauf.offenCent > 0 && <span style={{ width: breite(kauf.offenCent) }} />}
      </div>
      <input
        ref={feld} type="range" min={0} max={bis} step={SCHRITT} value={griff} aria-label="Budget einstellen"
        aria-valuetext={`${euro(griff)} Budget, das Setup kostet ${euro(preisCent)}`}
        onChange={(e) => ziehe(Math.max(MIN, Number(e.target.value)))}
        onKeyDown={() => { mitTaste.current = true }} onPointerDown={() => { mitTaste.current = false }} onBlur={fertig}
      />
    </div>
  )
}
