import type { ReactNode } from 'react'

type Option<T extends string> = { wert: T; titel: ReactNode; text?: ReactNode }

/** Mehrere Antworten möglich */
export function Mehrfach<T extends string>({ frage, hilfe, optionen, gewaehlt, onChange }: {
  frage: ReactNode; hilfe?: ReactNode; optionen: Option<T>[]; gewaehlt: T[]; onChange: (neu: T[]) => void
}) {
  return (
    <fieldset>
      <legend>{frage}</legend>
      {hilfe && <p className="leise">{hilfe}</p>}
      <div className="wahl">
        {optionen.map((o) => (
          <label key={o.wert}>
            <input type="checkbox" checked={gewaehlt.includes(o.wert)} onChange={(e) => onChange(e.target.checked ? [...gewaehlt, o.wert] : gewaehlt.filter((x) => x !== o.wert))} />
            <span>{o.titel}{o.text && <small>{o.text}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}

/** Genau eine Antwort */
export function Einfach<T extends string>({ name, frage, hilfe, optionen, gewaehlt, onChange }: {
  name: string; frage: ReactNode; hilfe?: ReactNode; optionen: Option<T>[]; gewaehlt: T; onChange: (neu: T) => void
}) {
  return (
    <fieldset>
      <legend>{frage}</legend>
      {hilfe && <p className="leise">{hilfe}</p>}
      <div className="wahl">
        {optionen.map((o) => (
          <label key={o.wert}>
            <input type="radio" name={name} checked={gewaehlt === o.wert} onChange={() => onChange(o.wert)} />
            <span>{o.titel}{o.text && <small>{o.text}</small>}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
