import { useEffect, useRef, type ReactNode } from 'react'
import { Assistent } from './assistent/Assistent'
import { Auswahl } from './auswahl/Auswahl'
import { Melder } from './Meldung'
import { Offenlegung } from './Offenlegung'
import { Quellen } from './Quellen'
import { useRoute, zerlege } from './route'
import { Geteilt } from './setups/Geteilt'
import { Setups } from './setups/Setups'
import { Vergleich } from './setups/Vergleich'
import { Start } from './start/Start'
import { Bestand } from './uebersicht/Bestand'
import { Plan } from './uebersicht/Plan'
import { Upgrade } from './uebersicht/Upgrade'
import { THEMEN, useZustand, type Zustand } from './zustand'

const REPO = 'https://github.com/Jakob180/setup-planer'

export function App() {
  const zustand = useZustand()
  const { basis, auswahl } = zerlege(useRoute())
  const [seite = '', ...rest] = basis
  const inhalt = useRef<HTMLElement>(null)
  const adresse = basis.join('/')
  const erste = useRef(true)

  // Beim Seitenwechsel nach oben und die Überschrift ansagen, wie es ein normaler Seitenaufruf täte.
  useEffect(() => {
    const h1 = inhalt.current?.querySelector('h1')
    document.title = h1 && seite && seite !== 'start' ? `${h1.textContent} – Setup-Planer` : 'Setup-Planer'
    if (erste.current) {
      erste.current = false
      return
    }
    window.scrollTo(0, 0)
    h1?.focus({ preventScroll: true })
  }, [adresse, seite])

  // Verschwindet der gedrückte Knopf durch die Änderung, sagt die Meldung, wo es weitergeht.
  const { meldung } = zustand
  useEffect(() => {
    if (meldung?.fokus) inhalt.current?.querySelector<HTMLElement>(`[data-platz="${meldung.fokus}"]`)?.focus()
  }, [meldung])

  const plan = () => <Plan zustand={zustand} />
  const seiten: Record<string, () => ReactNode> = {
    '': plan,
    // So hieß die Seite früher, gespeicherte Links sollen weiter gehen.
    ergebnis: plan,
    start: () => <Start zustand={zustand} />,
    jetzt: () => <Bestand zustand={zustand} />,
    upgrade: () => <Upgrade zustand={zustand} />,
    setups: () => <Setups zustand={zustand} />,
    vergleich: () => <Vergleich zustand={zustand} />,
    geteilt: () => <Geteilt key={rest[0]} zustand={zustand} code={rest[0] ?? ''} />,
    assistent: () => <Assistent zustand={zustand} schritt={rest[0]} />,
    quellen: () => <Quellen />,
    offenlegung: () => <Offenlegung repo={REPO} />,
  }

  return (
    <>
      <a className="sprung" href="#inhalt" onClick={(e) => { e.preventDefault(); inhalt.current?.focus() }}>Zum Inhalt springen</a>
      <Kopf zustand={zustand} seite={seite} />
      {!zustand.gesichert && <p className="nicht-gesichert meldung warnung" role="alert">Dein Browser speichert hier nichts, vielleicht im privaten Modus. <a href="#/setups">Sichere deine Setups als Datei</a>, sonst sind sie weg, wenn du die Seite schließt.</p>}
      <main id="inhalt" ref={inhalt} tabIndex={-1}>{(seiten[seite] ?? NichtGefunden)()}</main>
      <footer>
        <p>Preise sind Momentaufnahmen, es gilt der Preis im Shop. Keine Werbung, keine bezahlten Links.</p>
        <nav aria-label="Fußzeile">
          <a href="#/quellen">Daten und Quellen</a>
          <a href="#/offenlegung">Offenlegung</a>
          <a href={REPO}>Quellcode</a>
        </nav>
      </footer>
      {!OHNE_MELDUNG.includes(seite) && <Melder zustand={zustand} />}
      {auswahl && <Auswahl key={`${adresse} ${auswahl.kategorie} ${auswahl.platz}`} zustand={zustand} basis={basis} {...auswahl} />}
    </>
  )
}

/** Hier läge die letzte Meldung nur im Weg. Zurück im Plan steht sie wieder da. */
const OHNE_MELDUNG = ['start', 'assistent', 'vergleich']
/** Seiten ohne eigenen Menüpunkt und der, zu dem sie gehören */
const GEHOERT_ZU: Record<string, string> = { ergebnis: '', vergleich: 'setups', upgrade: 'jetzt' }
const MENUE = [['', 'Plan'], ['jetzt', 'Jetziges Setup'], ['setups', 'Setups'], ['assistent', 'Assistent']] as const

function Kopf({ zustand, seite }: { zustand: Zustand; seite: string }) {
  const namen = { auto: 'Auto', hell: 'Hell', dunkel: 'Dunkel' }
  return (
    <header className={seite === 'start' ? 'abend' : undefined}>
      <a className="marke" href="#/start">Setup-Planer</a>
      <nav aria-label="Hauptmenü">
        {MENUE.map(([pfad, name]) => <a key={pfad} href={`#/${pfad}`} aria-current={pfad === seite ? 'page' : pfad === GEHOERT_ZU[seite] ? 'true' : undefined}>{name}</a>)}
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
    <p><a href="#/">Zu deinem Plan</a></p>
  </section>
)
