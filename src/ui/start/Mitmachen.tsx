import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { betrieb } from '../../logik/betrieb'
import { bewerte, produktVon } from '../../logik/empfehlung'
import { euro, festeEinheiten, type Kategorie, type Produkt, type Setup } from '../../logik/modell'
import { Begriff } from '../Begriff'
import { titelVon } from '../format'
import { zeichenpositionen } from '../uebersicht/Buehne'
import { Balken } from '../uebersicht/Fps'
import { Zeichnung } from '../Zeichnung'
import { welt } from '../zustand'
import { GEHAEUSE, KARTEN, mitGehaeuse, mitKarte, upgradeBeispiel } from './proben'

const produkt = (id: string) => welt.katalog.find((p) => p.id === id)!
const teil = (setup: Setup, kategorie: Kategorie) => {
  const position = setup.positionen.find((p) => p.kategorie === kategorie)
  return position ? produktVon(position, welt) : null
}

/** Drei Dinge, die der Planer kann, jedes zum Ausprobieren: links steht, worum es geht, rechts passiert es. */
function Erklaert({ titel, text, bedienung, children }: { titel: string; text: ReactNode; bedienung: ReactNode; children: ReactNode }) {
  return (
    <section className="erklaert">
      <div className="worte">
        <h2>{titel}</h2>
        <p>{text}</p>
        {bedienung}
      </div>
      {children}
    </section>
  )
}

function Auswahl<T extends string>({ frage, ids, wert, onChange, name }: { frage: string; ids: readonly T[]; wert: T; onChange: (id: T) => void; name: (id: T) => ReactNode }) {
  return (
    <fieldset className="auswahlliste">
      <legend>{frage}</legend>
      {ids.map((id) => (
        <label key={id} className="haken"><input type="radio" name={frage} checked={id === wert} onChange={() => onChange(id)} /><span>{name(id)}</span></label>
      ))}
    </fieldset>
  )
}

export function PasstEs() {
  const [gehaeuse, setzeGehaeuse] = useState<(typeof GEHAEUSE)[number]>(GEHAEUSE[0])
  const setup = useMemo(() => mitGehaeuse(gehaeuse), [gehaeuse])
  const { pruefungen, lauf } = useMemo(() => {
    const b = bewerte(setup, welt)
    return { pruefungen: b.pruefungen, lauf: betrieb(setup, b) }
  }, [setup])
  const laenge = pruefungen.find((p) => p.regel === 'kartenlaenge')!
  const karte = teil(setup, 'grafikkarte')!
  return (
    <Erklaert
      titel="Passt alles zusammen?"
      text={<>Manchmal scheitert es an ein paar Millimetern, und das merkst du sonst erst beim Einbauen. Der Planer prüft Maße, Anschlüsse und Strom, bevor du etwas kaufst. Hier soll eine {titelVon(karte)} in den PC.</>}
      bedienung={(
        <>
          <Auswahl frage="In welches Gehäuse?" ids={GEHAEUSE} wert={gehaeuse} onChange={setzeGehaeuse} name={(id) => titelVon(produkt(id))} />
          <p className={`meldung ${laenge.ergebnis}`} role="status">{laenge.ergebnis === 'ok' ? <strong>Passt: </strong> : <strong>Fehler: </strong>}{festeEinheiten(laenge.erklaerung)}</p>
        </>
      )}
    >
      <div className="buehne"><Zeichnung positionen={zeichenpositionen(setup)} lauf={lauf} nurPc /></div>
    </Erklaert>
  )
}

export function WieFluessig() {
  const [karte, setzeKarte] = useState<(typeof KARTEN)[number]>(KARTEN[1])
  const { setup, fps } = useMemo(() => {
    const s = mitKarte(karte)
    return { setup: s, fps: bewerte(s, welt).fps }
  }, [karte])
  return (
    <Erklaert
      titel="Läuft dein Spiel flüssig?"
      text={<>Für bekannte Spiele schätzen wir die <Begriff name="fps" />. Grundlage sind Messungen aus Tests, und weil es Schätzungen sind, steht immer ein Bereich da. Tausch die Grafikkarte und schau, was sich tut.</>}
      bedienung={<Auswahl frage="Welche Grafikkarte?" ids={KARTEN} wert={karte} onChange={setzeKarte} name={(id) => <>{kurz(produkt(id))} <span className="leise">{euro(produkt(id).preis?.cent ?? 0)}</span></>} />}
    >
      <div className="fps kasten"><Balken ergebnisse={fps} gaming={setup.gaming!} knapp /></div>
    </Erklaert>
  )
}

/** "GeForce RTX 5060" oder "Ryzen 5 5600", ohne Hersteller und Ausführung */
const kurz = (p: Produkt) => /(GeForce|Radeon|Ryzen) (RTX |RX |\d )\d+\w*( XT| Ti)*/.exec(p.modell)?.[0] ?? titelVon(p)

export function WasBringtEs() {
  const [platz, nah] = useNah<HTMLDivElement>()
  // Dafür wird der halbe Katalog durchgerechnet. Das soll das Laden der Seite nicht aufhalten.
  const beispiel = useMemo(() => (nah ? upgradeBeispiel() : null), [nah])
  return (
    <Erklaert
      titel="Du hast schon einen PC?"
      text="Trag ein, was darin steckt. Dann siehst du, was er kann und welches neue Teil fürs Geld am meisten bringt."
      bedienung={<p><a className="knopf" href="#/jetzt">Jetziges Setup eintragen</a></p>}
    >
      <div className="kasten upgradeprobe" ref={platz}>
        {beispiel && <p className="leise">Zum Beispiel ein PC mit {kurz(teil(beispiel.alt, 'cpu')!)} und {kurz(teil(beispiel.alt, 'grafikkarte')!)}. {beispiel.upgrade ? 'Am meisten bringt hier:' : 'Zu den heutigen Preisen lohnt sich dafür kein neues Teil, und genau das sagen wir dir dann auch.'}</p>}
        {beispiel?.upgrade && (
          <>
            <h3>{beispiel.upgrade.titel}</h3>
            <p>{beispiel.upgrade.teile.map((t) => titelVon(t.produkt)).join(' und ')}</p>
            <ul className="wuensche">{beispiel.upgrade.nutzen.map((n) => <li key={n}>{festeEinheiten(n)}</li>)}</ul>
            <p className="betrag">{euro(beispiel.upgrade.preisCent)}</p>
          </>
        )}
      </div>
    </Erklaert>
  )
}

/** Wird wahr, sobald das Element bald ins Bild kommt, und bleibt es dann. */
function useNah<T extends Element>() {
  const platz = useRef<T>(null)
  const [nah, setzeNah] = useState(false)
  useEffect(() => {
    const wache = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return
      setzeNah(true)
      wache.disconnect()
    }, { rootMargin: '600px' })
    wache.observe(platz.current!)
    return () => wache.disconnect()
  }, [])
  return [platz, nah] as const
}
