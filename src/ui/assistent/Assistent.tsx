import { useState, type FormEvent } from 'react'
import { pruefeSchritt, schritte, type SchrittName } from '../../logik/assistent'
import { geheZu } from '../route'
import type { Zustand } from '../zustand'
import { SCHRITTE } from './schritte'

const TITEL: Record<SchrittName, string> = {
  budget: 'Wie viel willst du ausgeben?',
  vorhanden: 'Was hast du schon?',
  zweck: 'Wofür brauchst du es?',
  gaming: 'Was willst du spielen?',
  office: 'Wie arbeitest du?',
  schule: 'Was machst du für Schule oder Uni?',
  programmieren: 'Was programmierst du?',
  video: 'Was bearbeitest du?',
  streaming: 'Wie willst du streamen?',
  server: 'Was soll der Server können?',
  vorlieben: 'Was ist dir noch wichtig?',
}

export function Assistent({ zustand, schritt: ausAdresse }: { zustand: Zustand; schritt: string | undefined }) {
  const { entwurf } = zustand
  const liste = schritte(entwurf)
  const nr = Math.max(0, liste.findIndex((s) => s === ausAdresse))
  const schritt = liste[nr]!
  const [versucht, setzeVersucht] = useState<SchrittName | null>(null)
  const hinweis = pruefeSchritt(schritt, entwurf)
  const letzter = nr === liste.length - 1
  const Inhalt = SCHRITTE[schritt]

  function weiter(e: FormEvent) {
    e.preventDefault()
    if (hinweis) return setzeVersucht(schritt)
    if (!letzter) return geheZu(`assistent/${liste[nr + 1]}`)
    // Wer über die Adresse gesprungen ist, landet beim ersten unvollständigen Schritt.
    const offen = liste.find((s) => pruefeSchritt(s, entwurf))
    if (offen) {
      setzeVersucht(offen)
      return geheZu(`assistent/${offen}`)
    }
    if (zustand.planeEntwurf()) geheZu('')
  }

  return (
    <form className="assistent" onSubmit={weiter} noValidate>
      <div className="fortschritt">
        <p>Schritt {nr + 1} von {liste.length}</p>
        <progress max={liste.length} value={nr + 1} aria-hidden="true" />
      </div>
      <h1 tabIndex={-1}>{TITEL[schritt]}</h1>
      <Inhalt entwurf={entwurf} aendere={zustand.aendereEntwurf} zustand={zustand} />
      {letzter && zustand.unmoeglich && (
        <div className="meldung fehler" role="alert">
          <p>{zustand.unmoeglich}</p>
          <p><a href="#/assistent/vorhanden">Vorhandene und selbst gewählte Teile ändern</a></p>
        </div>
      )}
      <p className="hinweis-fehlt" role="alert">{versucht === schritt && hinweis}</p>
      <div className="knoepfe unten">
        {nr > 0 && <a className="knopf" href={`#/assistent/${liste[nr - 1]}`}>Zurück</a>}
        <button type="submit" className="haupt">{letzter ? 'Plan erstellen' : 'Weiter'}</button>
      </div>
    </form>
  )
}
