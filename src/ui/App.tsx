import { useEffect, useRef, type ReactNode } from 'react'
import { Assistent } from './assistent/Assistent'
import { Ergebnis } from './ergebnis/Ergebnis'
import { Offenlegung } from './Offenlegung'
import { Quellen } from './Quellen'
import { useRoute } from './route'
import { Start } from './Start'
import { THEMEN, useZustand, type Zustand } from './zustand'

const REPO = 'https://github.com/Jakob180/setup-planer'

export function App() {
  const zustand = useZustand()
  const [seite = '', ...rest] = useRoute()
  const inhalt = useRef<HTMLElement>(null)
  const adresse = [seite, ...rest].join('/')
  const erste = useRef(true)

  // Beim Seitenwechsel nach oben und die Überschrift ansagen, wie es ein normaler Seitenaufruf täte.
  useEffect(() => {
    const h1 = inhalt.current?.querySelector('h1')
    document.title = h1 && seite ? `${h1.textContent} – Setup-Planer` : 'Setup-Planer'
    if (erste.current) {
      erste.current = false
      return
    }
    window.scrollTo(0, 0)
    h1?.focus({ preventScroll: true })
  }, [adresse, seite])

  const seiten: Record<string, () => ReactNode> = {
    '': () => <Start zustand={zustand} />,
    assistent: () => <Assistent zustand={zustand} schritt={rest[0]} />,
    ergebnis: () => <Ergebnis zustand={zustand} />,
    quellen: () => <Quellen />,
    offenlegung: () => <Offenlegung repo={REPO} />,
  }

  return (
    <>
      <a className="sprung" href="#inhalt" onClick={(e) => { e.preventDefault(); inhalt.current?.focus() }}>Zum Inhalt springen</a>
      <Kopf zustand={zustand} />
      <main id="inhalt" ref={inhalt} tabIndex={-1}>{(seiten[seite] ?? NichtGefunden)()}</main>
      <footer>
        <p>Preise sind Momentaufnahmen, es gilt der Preis im Shop. Keine Werbung, keine bezahlten Links.</p>
        <nav aria-label="Fußzeile">
          <a href="#/quellen">Daten und Quellen</a>
          <a href="#/offenlegung">Offenlegung</a>
          <a href={REPO}>Quellcode</a>
        </nav>
      </footer>
    </>
  )
}

function Kopf({ zustand }: { zustand: Zustand }) {
  const namen = { auto: 'Auto', hell: 'Hell', dunkel: 'Dunkel' }
  return (
    <header>
      <a className="marke" href="#/">Setup-Planer</a>
      <nav aria-label="Hauptmenü">
        <a href="#/assistent">Planen</a>
        {zustand.setup && <a href="#/ergebnis">Mein Setup</a>}
      </nav>
      <label className="thema">
        <span className="nur-vorlesen">Farbschema</span>
        <select value={zustand.thema} onChange={(e) => zustand.setzeThema(THEMEN.find((t) => t === e.target.value) ?? 'auto')}>
          {THEMEN.map((t) => <option key={t} value={t}>{namen[t]}</option>)}
        </select>
      </label>
    </header>
  )
}

const NichtGefunden = () => (
  <section className="text">
    <h1 tabIndex={-1}>Diese Seite gibt es nicht</h1>
    <p><a href="#/">Zur Startseite</a></p>
  </section>
)
