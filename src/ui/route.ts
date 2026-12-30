import { useSyncExternalStore } from 'react'
import { KATEGORIEN, type Kategorie } from '../logik/modell'
import { istLeer, type Sammlung } from '../logik/setups'

/** Adressen hinter dem #: GitHub Pages kennt keine Unterseiten, so funktioniert trotzdem jeder Link. */
const pfadIn = (url: string) => (url.split('#')[1] ?? '').replace(/^\//, '')
const lies = () => pfadIn(window.location.hash)

/** Die Adresse vor dem letzten Wechsel, `null` direkt nach dem Laden */
let vorige: string | null = null

export function useRoute(): string[] {
  const pfad = useSyncExternalStore(
    (melde) => {
      const beiWechsel = (e: HashChangeEvent) => {
        vorige = e.oldURL
        melde()
      }
      window.addEventListener('hashchange', beiWechsel)
      return () => window.removeEventListener('hashchange', beiWechsel)
    },
    lies,
  )
  return pfad.split('/').filter(Boolean)
}

export const geheZu = (pfad: string) => {
  window.location.hash = `#/${pfad}`
}

/** Neue Besucher sehen zuerst die Startseite. Wer schon etwas geplant hat oder einem Link folgt, wird nicht aufgehalten. */
export const zurStartseite = (hash: string, sammlung: Sammlung) => hash === '' && istLeer(sammlung)

export type AuswahlAdresse = { kategorie: Kategorie; platz: string | undefined }

/**
 * Das Auswahlfenster hat eine eigene Adresse, damit es die Zurück-Taste am Handy schließt.
 * "jetzt/waehlen/ssd/ssd-2" heißt: über der Seite "jetzt" die Position "ssd-2" neu besetzen.
 */
export function zerlege(pfad: string[]): { basis: string[]; auswahl: AuswahlAdresse | null } {
  const i = pfad.indexOf('waehlen')
  if (i < 0) return { basis: pfad, auswahl: null }
  const kategorie = KATEGORIEN.find((k) => k === pfad[i + 1])
  return { basis: pfad.slice(0, i), auswahl: kategorie ? { kategorie, platz: pfad[i + 2] } : null }
}

export const waehlen = (basis: string, kategorie: Kategorie, platz?: string) =>
  `#/${[basis, 'waehlen', kategorie, platz].filter(Boolean).join('/')}`

/** Liegt im Verlauf direkt davor die Seite `basis`? */
export const kamVon = (vorher: string | null, basis: string[]) => vorher !== null && pfadIn(vorher) === basis.join('/')

/** Schließt das Auswahlfenster, ohne im Verlauf eine Spur zu hinterlassen. */
export function schliesseAuswahl(basis: string[]) {
  if (kamVon(vorige, basis)) window.history.back()
  else window.location.replace(`#/${basis.join('/')}`)
}
