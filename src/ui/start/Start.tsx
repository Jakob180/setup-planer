import type { ReactNode } from 'react'
import { PREISSTAND } from '../../katalog'
import { datum } from '../format'
import type { Zustand } from '../zustand'
import { Held } from './Held'
import { PasstEs, WasBringtEs, WieFluessig } from './Mitmachen'

/** Für alle, die zum ersten Mal da sind: erst ausprobieren, dann erklären. Der Planer selbst liegt eine Seite weiter. */
export function Start({ zustand }: { zustand: Zustand }) {
  const los = <Los zustand={zustand} />
  return (
    <div className="start">
      <Held zustand={zustand} los={los} />
      <section>
        <h2>So kommst du zu deinem Setup</h2>
        <ol className="ablauf">
          <Schritt nr={1} titel="Sag, was du brauchst">Ein paar Fragen zu Budget, Zweck und dem, was du schon hast. Fachwörter erklären wir gleich dabei.</Schritt>
          <Schritt nr={2} titel="Schau dir den Vorschlag an">Du siehst dein Setup als Zeichnung, mit Preis und Begründung zu jedem Teil. Was dir nicht gefällt, tauschst du aus.</Schritt>
          <Schritt nr={3} titel="Kauf ein und hak ab">Von jedem Vorschlag führt ein Link zum Shop. Der Plan merkt sich, was du schon hast und was noch offen ist.</Schritt>
        </ol>
      </section>
      <PasstEs />
      <WieFluessig />
      <WasBringtEs />
      <Fragen />
      <section className="schluss">
        <h2>Und wie sieht deins aus?</h2>
        {los}
      </section>
    </div>
  )
}

function Los({ zustand }: { zustand: Zustand }) {
  return <a className="knopf haupt los" href="#/">{zustand.plan.positionen.length > 0 ? 'Weiter zu deinem Plan' : 'Jetzt planen'}</a>
}

const Schritt = ({ nr, titel, children }: { nr: number; titel: string; children: ReactNode }) => (
  <li>
    <span className="nr" aria-hidden="true">{nr}</span>
    <h3>{titel}</h3>
    <p>{children}</p>
  </li>
)

function Fragen() {
  return (
    <section className="erklaert">
      <h2>Kurz gefragt</h2>
      <div className="antworten">
        <Frage titel="Was kostet das?">Nichts. Das ist ein Schülerprojekt ohne Werbung, ohne bezahlte Links und ohne Anmeldung.</Frage>
        <Frage titel="Kann ich hier auch einkaufen?">Nein, hier planst du nur. Gekauft wird im Shop, zu dem der Link führt.</Frage>
        <Frage titel="Woher kommen die Preise?">Ein Programm holt sie einmal am Tag aus den Shops, zuletzt am {datum(PREISSTAND)}. Es ist immer der Preis in einem bestimmten Shop, anderswo kann es billiger sein.</Frage>
        <Frage titel="Sucht das eine KI aus?">Nein, das machen feste Regeln, die du nachlesen kannst. Mehr dazu unter <a href="#/quellen">Daten und Quellen</a>.</Frage>
        <Frage titel="Was passiert mit meinen Daten?">Deine Pläne bleiben in deinem Browser auf diesem Gerät. Unter <a href="#/setups">Setups</a> sicherst du sie als Datei und nimmst sie so auch auf ein anderes Gerät mit.</Frage>
        <Frage titel="Kann ich mein Setup herzeigen?">Ja, mit einem Link. Budget, Kaufdaten und Notizen sind darin nicht enthalten.</Frage>
      </div>
    </section>
  )
}

const Frage = ({ titel, children }: { titel: string; children: ReactNode }) => (
  <details>
    <summary>{titel}</summary>
    <p>{children}</p>
  </details>
)
