import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { alsText, ausText } from '../../logik/teilen'
import type { Setup } from '../../logik/modell'
import { packe } from '../../teilen'

/** `null`, solange gepackt wird, `''`, wenn aus diesem Setup kein brauchbarer Link wird */
function useLink(setup: Setup): string | null {
  const [link, setzeLink] = useState<string | null>(null)
  useEffect(() => {
    let aktuell = true
    const text = alsText(setup)
    // Lieber hier merken, dass der Empfänger nichts damit anfangen könnte, als erst bei ihm.
    if (!ausText(text)) setzeLink('')
    else void packe(text).then((code) => aktuell && setzeLink(`${window.location.href.split('#')[0]}#/geteilt/${code}`))
    return () => { aktuell = false }
  }, [setup])
  return link
}

export function TeilenFenster({ setup, onZu }: { setup: Setup; onZu: () => void }) {
  const fenster = useRef<HTMLDialogElement>(null)
  const feld = useRef<HTMLInputElement>(null)
  const link = useLink(setup)
  const [kopiert, setzeKopiert] = useState<boolean | null>(null)

  useLayoutEffect(() => {
    const d = fenster.current!
    d.showModal()
    return () => d.close()
  }, [])

  async function kopiere() {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setzeKopiert(true)
    } catch {
      // Ohne https gibt es keine Zwischenablage, der alte Weg geht trotzdem.
      feld.current?.select()
      setzeKopiert(document.execCommand('copy'))
    }
  }

  return (
    <dialog
      ref={fenster} className="fenster" aria-labelledby="teilen-titel"
      onClose={(e) => { if (!e.currentTarget.open) onZu() }}
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
    >
      <div className="innen">
        <div className="auswahl-kopf">
          <h2 id="teilen-titel">„{setup.name}“ teilen</h2>
          <button type="button" onClick={() => fenster.current?.close()}>Schließen</button>
        </div>
        <p>Wer den Link öffnet, sieht dein Setup und kann es als eigenes übernehmen. An deinem ändert sich dadurch nichts.</p>
        {link === '' ? <p className="meldung fehler" role="alert">Dieses Setup ist für einen Link zu groß. Teil es auf oder gib es als Datei weiter.</p> : (
          <>
            <label className="feld"><span>Link</span><input ref={feld} readOnly value={link ?? 'Wird erstellt …'} onFocus={(e) => e.target.select()} /></label>
            <div className="knoepfe">
              <button type="button" className="haupt" disabled={!link} onClick={() => void kopiere()}>Link kopieren</button>
              {'share' in navigator && <button type="button" disabled={!link} onClick={() => void navigator.share({ title: setup.name, url: link! }).catch(() => {})}>Senden an …</button>}
            </div>
            <p role="status">{kopiert === true && 'Der Link ist kopiert.'}{kopiert === false && 'Kopieren geht hier nicht. Markier den Link und kopier ihn selbst.'}</p>
          </>
        )}
        <ul className="wuensche">
          <li>Im Link stehen Name, Teile, Preise, gewählte Spiele und was schon vorhanden ist.</li>
          <li className="nein">Nicht im Link: Budget, bezahlte Beträge, Kaufdaten, Notizen und Gebrauchtwerte.</li>
        </ul>
        <p className="leise">Das Setup steckt im Link selbst und wird nirgends hochgeladen. Änderst du es später, schick einen neuen Link.</p>
      </div>
    </dialog>
  )
}
