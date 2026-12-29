import type { Zustand } from './zustand'

/** Sagt, was sich gerade geändert hat, und nimmt es auf Wunsch zurück. Bleibt stehen, bis man sie schließt. */
export function Melder({ zustand: { meldung, kannZurueck, zurueck, schliesseMeldung } }: { zustand: Zustand }) {
  return (
    <div className="melder" role="status">
      {meldung && (
        <div>
          <p>{meldung.text}</p>
          {meldung.zeilen && meldung.zeilen.length > 0 && <ul>{meldung.zeilen.map((z) => <li key={z}>{z}</li>)}</ul>}
          <p className="knoepfe">
            {kannZurueck && <button type="button" className="schlicht" onClick={zurueck}>Rückgängig</button>}
            <button type="button" className="schlicht" onClick={schliesseMeldung}>Schließen</button>
          </p>
        </div>
      )}
    </div>
  )
}
