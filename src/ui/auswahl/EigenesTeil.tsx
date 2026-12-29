import { useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { katalog } from '../../katalog'
import { ECKDATEN, alsEingabe, eigenesProdukt, leereEingabe, type EigeneEingabe, type Eckdatum, type Eingabefehler } from '../../logik/eigen'
import type { Kategorie, Produkt } from '../../logik/modell'
import { heute } from '../format'

/** Formular für ein Teil, das nicht im Katalog steht. Nur der Name ist Pflicht. */
export function EigenesTeil({ kategorie, mitPreis, vorher, onFertig }: {
  kategorie: Kategorie; mitPreis: boolean; vorher: Produkt | null; onFertig: (p: Produkt) => void
}) {
  const [e, setze] = useState<EigeneEingabe>(() => (vorher ? alsEingabe(vorher) : leereEingabe(kategorie)))
  const [fehler, setzeFehler] = useState<Eingabefehler>({})
  const form = useRef<HTMLFormElement>(null)
  const fragen = ECKDATEN[kategorie] ?? []
  const mitModell = fragen.some((f) => f.feld === 'chip')

  function sende(ereignis: FormEvent) {
    ereignis.preventDefault()
    const ergebnis = eigenesProdukt(e, katalog, heute())
    if ('produkt' in ergebnis) return onFertig(ergebnis.produkt)
    setzeFehler(ergebnis.fehler)
    const [erstes] = Object.keys(ergebnis.fehler)
    form.current?.querySelector<HTMLElement>(`[name="${erstes}"]`)?.focus()
  }
  const feld = (name: 'name' | 'preis' | 'link') => ({ name, value: e[name], onChange: (x: { target: { value: string } }) => setze({ ...e, [name]: x.target.value }) })
  const eckdatum = (f: Eckdatum) => ({ frage: f, wert: e.eckdaten[f.feld] ?? '', fehler: fehler[f.feld], onChange: (wert: string) => setze({ ...e, eckdaten: { ...e.eckdaten, [f.feld]: wert } }) })

  return (
    <form ref={form} className="eigenes" onSubmit={sende} noValidate>
      {fragen.filter((f) => f.feld === 'chip').map((f) => <EckdatenFeld key={f.feld} {...eckdatum(f)} />)}
      <Feld label={mitModell ? 'Bezeichnung' : 'Name'} hilfe={mitModell ? 'Kann leer bleiben, wenn du oben ein Modell gewählt hast.' : undefined} fehler={fehler.name}>
        {(id) => <input {...id} {...feld('name')} maxLength={80} autoComplete="off" />}
      </Feld>
      {mitPreis && (
        <>
          <Feld label="Preis in Euro" hilfe="Freiwillig. Ohne Preis fehlt das Teil in der Summe." fehler={fehler.preis}>{(id) => <input {...id} {...feld('preis')} inputMode="decimal" autoComplete="off" />}</Feld>
          <Feld label="Link zum Shop" hilfe="Freiwillig" fehler={fehler.link}>{(id) => <input {...id} {...feld('link')} type="url" inputMode="url" autoComplete="off" />}</Feld>
        </>
      )}
      {fragen.length > 0 && (
        <fieldset className="eckdaten">
          <legend>Technische Daten</legend>
          <p className="leise">Alles freiwillig. Was du leer lässt, können wir nicht prüfen, das steht dann auch so da.{mitModell && ' Zu bekannten Modellen ergänzen wir die Daten selbst.'}</p>
          {fragen.filter((f) => f.feld !== 'chip').map((f) => <EckdatenFeld key={f.feld} {...eckdatum(f)} />)}
        </fieldset>
      )}
      <div className="knoepfe"><button type="submit" className="haupt">{vorher ? 'Speichern' : 'Teil übernehmen'}</button></div>
    </form>
  )
}

type Kennung = { id: string; 'aria-invalid': boolean; 'aria-describedby': string | undefined }

function Feld({ label, hilfe, fehler, children }: { label: string; hilfe?: string; fehler?: string; children: (kennung: Kennung) => ReactNode }) {
  const id = useId()
  return (
    <div className="feld">
      <label htmlFor={id}>{label}</label>
      {children({ id, 'aria-invalid': fehler !== undefined, 'aria-describedby': fehler || hilfe ? `${id}-h` : undefined })}
      {(fehler || hilfe) && <small id={`${id}-h`} className={fehler ? 'fehler-text' : undefined}>{fehler ?? hilfe}</small>}
    </div>
  )
}

function EckdatenFeld({ frage, wert, fehler, onChange }: { frage: Eckdatum; wert: string; fehler: string | undefined; onChange: (wert: string) => void }) {
  return (
    <Feld label={frage.frage} hilfe={frage.hilfe} fehler={fehler}>
      {(kennung) => (frage.optionen ? (
        <select {...kennung} name={frage.feld} value={wert} onChange={(e) => onChange(e.target.value)}>
          <option value="">{frage.feld === 'chip' ? 'Anderes Modell oder weiß ich nicht' : 'Weiß ich nicht'}</option>
          {frage.optionen.map((o) => <option key={o.wert} value={o.wert}>{o.text}</option>)}
        </select>
      ) : (
        <span className="mit-einheit"><input {...kennung} name={frage.feld} inputMode="numeric" value={wert} onChange={(e) => onChange(e.target.value)} /> {frage.einheit}</span>
      ))}
    </Feld>
  )
}
