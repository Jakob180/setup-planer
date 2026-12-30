import { useEffect, useMemo, useState } from 'react'
import { kurzdaten } from '../../logik/auswahl'
import { OPENDB, ausDatenbank } from '../../logik/datenbank'
import { bewerte, produktVon } from '../../logik/empfehlung'
import { euro, festeEinheiten, type Position, type Setup } from '../../logik/modell'
import { legeAn, offenes } from '../../logik/setups'
import { alsEigenes, ausText } from '../../logik/teilen'
import { entpacke } from '../../teilen'
import { platzName, titelVon } from '../format'
import { gruppen, nummern } from '../gruppen'
import { geheZu } from '../route'
import { Fps, LaptopFps } from '../uebersicht/Fps'
import { Buehne } from '../uebersicht/Buehne'
import { Pruefungen } from '../uebersicht/Pruefungen'
import { Betrag, Shop } from '../uebersicht/Teileliste'
import { hatPc } from '../uebersicht/Uebersicht'
import { gezeigt, mitMaus, useIstGezeigt } from '../zeiger'
import { welt, type Zustand } from '../zustand'

/** Ein Setup, das jemand geschickt hat. Nur zum Ansehen, bis man es als eigenes speichert. */
export function Geteilt({ zustand, code }: { zustand: Zustand; code: string }) {
  const [setup, setzeSetup] = useState<Setup | null | 'laedt'>('laedt')
  useEffect(() => {
    let aktuell = true
    void entpacke(code).then((text) => aktuell && setzeSetup(text === null ? null : ausText(text)))
    return () => { aktuell = false }
  }, [code])

  if (setup === 'laedt') return <h1 tabIndex={-1}>Geteiltes Setup</h1>
  if (setup === null) {
    return (
      <section className="text">
        <h1 tabIndex={-1}>Dieser Link ist unvollständig</h1>
        <p>Vielleicht wurde er beim Kopieren oder Verschicken abgeschnitten. Lass ihn dir noch einmal schicken.</p>
        <p><a href="#/">Zu deinem Plan</a></p>
      </section>
    )
  }
  return <Ansicht zustand={zustand} setup={setup} />
}

function Ansicht({ zustand, setup }: { zustand: Zustand; setup: Setup }) {
  const bewertung = useMemo(() => bewerte(setup, welt), [setup])
  const allesDa = setup.positionen.every((p) => p.status === 'habe')
  const nr = nummern(setup)

  function speichere() {
    const neu = legeAn(zustand.sammlung, alsEigenes(setup))
    zustand.aendereAlle(neu, { text: `„${offenes(neu).name}“ ist jetzt eines deiner Setups.` })
    geheZu('')
  }

  return (
    <div className="uebersicht">
      <div className="ueberblick">
        <h1 tabIndex={-1}>{setup.name}</h1>
        <p>Dieses Setup hat dir jemand geschickt. Du siehst es nur an, deine eigenen bleiben, wie sie sind.</p>
        <div className="knoepfe"><button type="button" className="haupt" onClick={speichere}>Als eigenes Setup speichern</button></div>
      </div>
      <Buehne setup={setup} mitPreis={!allesDa} zahlen={() => !allesDa && (
        <div className="kosten">
          <p className="preis">{euro(bewertung.preisCent)}</p>
          {bewertung.ohnePreis.length > 0 && <p className="leise">Ohne Preis und nicht mitgezählt: {bewertung.ohnePreis.join(', ')}.</p>}
        </div>
      )} />
      <div className="teile">
        {gruppen(setup).map(({ name, zeilen }) => {
          const hier = zeilen.flatMap((k) => setup.positionen.filter((p) => p.kategorie === k))
          return hier.length > 0 && (
            <section key={name}>
              <h2>{name}</h2>
              <ol>{hier.map((p) => <Teil key={p.id} setup={setup} position={p} nr={nr.get(p.id)!} ohneBetrag={allesDa} />)}</ol>
            </section>
          )
        })}
      </div>
      <aside>
        <Pruefungen pruefungen={bewertung.pruefungen} art={allesDa ? 'bestand' : 'plan'} planeRest={null} />
        {hatPc(setup) && setup.gaming && <Fps ergebnisse={bewertung.fps} gaming={setup.gaming} />}
        {!hatPc(setup) && setup.gaming && setup.positionen.some((p) => p.kategorie === 'laptop') && <LaptopFps />}
      </aside>
    </div>
  )
}

function Teil({ setup, position, nr, ohneBetrag }: { setup: Setup; position: Position; nr: number; ohneBetrag: boolean }) {
  const produkt = produktVon(position, welt)
  const hier = useIstGezeigt(position.id)
  return (
    <li className={hier ? 'gezeigt' : undefined} onPointerMove={mitMaus(() => gezeigt.setze(position.id))} onPointerLeave={mitMaus(() => gezeigt.setze(null))}>
      <span className="nr" aria-hidden="true">{nr}</span>
      <div>
        <p className="art">{platzName(position, setup)}</p>
        <h3>{position.menge > 1 && `${position.menge} × `}{produkt ? titelVon(produkt) : 'Dieses Teil ist nicht mehr im Katalog'}</h3>
        {produkt && kurzdaten(produkt) && <p>{festeEinheiten(kurzdaten(produkt))}</p>}
        {produkt && ausDatenbank(produkt) && <p className="leise">Ungeprüfte Angaben aus <a href={OPENDB.url} target="_blank" rel="noreferrer">{OPENDB.name}</a></p>}
        {position.status !== 'habe' && produkt?.preis && <Shop produkt={produkt} fremd />}
      </div>
      {!ohneBetrag && <Betrag position={position} produkt={produkt} />}
    </li>
  )
}
