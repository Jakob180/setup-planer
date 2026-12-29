import { useSyncExternalStore } from 'react'

/** Adressen hinter dem #: GitHub Pages kennt keine Unterseiten, so funktioniert trotzdem jeder Link. */
const lies = () => window.location.hash.replace(/^#\/?/, '')

export function useRoute(): string[] {
  const pfad = useSyncExternalStore(
    (melde) => {
      window.addEventListener('hashchange', melde)
      return () => window.removeEventListener('hashchange', melde)
    },
    lies,
  )
  return pfad.split('/').filter(Boolean)
}

export const geheZu = (pfad: string) => {
  window.location.hash = `#/${pfad}`
}
