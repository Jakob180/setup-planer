import { useEffect, useRef, useState, type FormEvent } from 'react'
import { bewerte } from '../../logik/empfehlung'
import { kaufstand } from '../../logik/kauf'
import { euro, type Setup } from '../../logik/modell'
import { NAME_LAENGE, benenne, kopiere, legeAn, loesche, offenes } from '../../logik/setups'
import { geheZu } from '../route'
import { welt, type Zustand } from '../zustand'
import { Sicherung } from './Sicherung'
import { TeilenFenster } from './TeilenFenster'

export function Setups({ zustand }: { zustand: Zustand }) {
  const { sammlung } = zustand
  const [teilt, setzeTeilt] = useState<Setup | null>(null)
  return (
    <div className="setups">
      <h1 tabIndex={-1} data-platz="titel">Meine Setups</h1>
      <ul className="setupliste">
        {sammlung.plaene.map((p) => <Zeile key={p.id} zustand={zustand} setup={p} onTeilen={() => setzeTeilt(p)} />)}
      </ul>
      <div className="knoepfe">
        <button type="button" onClick={() => { zustand.aendereAlle(legeAn(sammlung)); geheZu('') }}>Neues Setup</button>
        {[...sammlung.plaene, sammlung.bestand].filter((s) => s.positionen.length > 0).length > 1 && <a className="knopf" href="#/vergleich">Vergleichen</a>}
      </div>
      <Sicherung zustand={zustand} />
      {teilt && <TeilenFenster setup={teilt} onZu={() => setzeTeilt(null)} />}
    </div>
  )
}

function inhalt(setup: Setup): string {
  if (setup.positionen.length === 0) return 'Noch leer'
  const { preisCent, restCent } = bewerte(setup, welt)
  const { erledigt, gesamt } = kaufstand(setup, welt)
  return [
    setup.positionen.length === 1 ? 'Ein Teil' : `${setup.positionen.length} Teile`,
    gesamt > 0 && euro(preisCent),
    restCent !== null && restCent < 0 && `${euro(-restCent)} über dem Budget`,
    erledigt > 0 && (erledigt === gesamt ? 'alles bestellt oder gekauft' : `${erledigt} von ${gesamt} bestellt oder gekauft`),
  ].filter(Boolean).join(', ')
}

function Zeile({ zustand, setup, onTeilen }: { zustand: Zustand; setup: Setup; onTeilen: () => void }) {
  const { sammlung } = zustand
  const [name, setzeName] = useState<string | null>(null)
  const umbenennen = useRef<HTMLButtonElement>(null)
  const warOffen = useRef(false)
  const offen = setup.id === sammlung.aktiv
  const benennt = name !== null

  // Das Feld verschwindet beim Speichern und Abbrechen, der Fokus geht dann zurück auf den Knopf.
  useEffect(() => {
    if (warOffen.current && !benennt) umbenennen.current?.focus()
    warOffen.current = benennt
  }, [benennt])

  function speichere(e: FormEvent) {
    e.preventDefault()
    zustand.aendereAlle(benenne(sammlung, setup.id, name ?? ''))
    setzeName(null)
  }
  function entferne() {
    const neu = loesche(sammlung, setup.id)
    zustand.aendereAlle(neu, { text: `„${setup.name}“ ist gelöscht.`, fokus: `setup-${offenes(neu).id}` })
  }
  function verdopple() {
    const neu = kopiere(sammlung, setup.id)
    zustand.aendereAlle(neu, { text: `„${offenes(neu).name}“ ist angelegt.`, geaendert: [offenes(neu).id], fokus: `setup-${offenes(neu).id}` })
  }

  return (
    <li data-platz={`setup-${setup.id}`} tabIndex={-1} aria-current={offen ? 'true' : undefined}>
      {benennt ? (
        <form className="benennen" onSubmit={speichere} onKeyDown={(e) => e.key === 'Escape' && setzeName(null)}>
          <label className="feld"><span>Name</span><input autoFocus value={name} maxLength={NAME_LAENGE} onFocus={(e) => e.target.select()} onChange={(e) => setzeName(e.target.value)} /></label>
          <button type="submit">Speichern</button>
          <button type="button" className="schlicht" onClick={() => setzeName(null)}>Abbrechen</button>
        </form>
      ) : <h2>{setup.name}</h2>}
      <p>{inhalt(setup)}{offen && <>, <strong>gerade offen</strong></>}</p>
      <div className="handgriffe">
        <button type="button" className="schlicht" aria-label={`${setup.name} öffnen`} onClick={() => { zustand.oeffne(setup.id); geheZu('') }}>Öffnen</button>
        {setup.positionen.length > 0 && <button type="button" className="schlicht" aria-label={`${setup.name} teilen`} onClick={onTeilen}>Teilen</button>}
        {setup.positionen.length > 0 && <button type="button" className="schlicht" aria-label={`${setup.name} kopieren`} onClick={verdopple}>Kopieren</button>}
        <button ref={umbenennen} type="button" className="schlicht" aria-label={`${setup.name} umbenennen`} onClick={() => setzeName(setup.name)}>Umbenennen</button>
        <button type="button" className="schlicht" aria-label={`${setup.name} löschen`} onClick={entferne}>Löschen</button>
      </div>
    </li>
  )
}
