import { bestandswert, marktplaetze, setzePrivat } from '../../logik/bauen'
import { euro, type Position, type Produkt, type Setup } from '../../logik/modell'
import { BetragFeld } from '../BetragFeld'
import { useZaehler } from '../format'
import { geheZu } from '../route'
import { welt, type Zustand } from '../zustand'
import { Uebersicht } from './Uebersicht'

/** Was schon am Tisch steht: Passt es zusammen, was kann es, was ist es noch wert? */
export function Bestand({ zustand }: { zustand: Zustand }) {
  const { bestand } = zustand
  const leer = bestand.positionen.length === 0

  function weiterplanen() {
    zustand.aendereEntwurf({ vorhanden: bestand.positionen.map((p) => p.id) })
    geheZu('assistent')
  }

  return (
    <Uebersicht
      zustand={zustand} art="bestand" titel={leer ? 'Trag ein, was du schon hast' : 'Dein jetziges Setup'}
      einstieg={leer && (
        <div className="einstieg">
          <p>Tipp auf ein Plus und such dein Teil. Danach siehst du, ob alles zusammenpasst, wie gut Spiele darauf laufen und was es zusammen wert ist.</p>
          <p className="leise">Welche Teile in deinem PC stecken, zeigt Windows im Task-Manager unter „Leistung“. Alles bleibt auf deinem Gerät.</p>
        </div>
      )}
      zahlen={({ setup }) => !leer && (
        <div className="kosten">
          <Wert bestand={setup} />
          <div className="knoepfe">
            <a className="knopf haupt" href="#/upgrade">Upgrade finden</a>
            <button type="button" onClick={weiterplanen}>Mit diesen Teilen neu planen</button>
          </div>
        </div>
      )}
      zusatz={(position, produkt) => <Teilwert zustand={zustand} position={position} produkt={produkt} />}
    />
  )
}

function Wert({ bestand }: { bestand: Setup }) {
  const w = bestandswert(bestand, welt)
  const wert = useZaehler(w.wertCent)
  const mitWert = bestand.positionen.length - w.ohneWert
  return (
    <>
      {mitWert > 0 && (
        <>
          <p>Wert nach deinen Angaben</p>
          <p className="preis"><span aria-hidden="true">{euro(wert)}</span><span className="nur-vorlesen" aria-live="polite">{euro(w.wertCent)}</span></p>
        </>
      )}
      {w.ohneWert > 0 && (
        <p>
          {mitWert === 0 ? 'Willst du wissen, was dein Setup wert ist? Trag bei jedem Teil den Gebrauchtpreis ein.' : w.ohneWert === 1 ? 'Bei einem Teil fehlt der Wert noch.' : `Bei ${w.ohneWert} Teilen fehlt der Wert noch.`}
          {' '}Die Links dabei zeigen dir, was andere dafür verlangen oder bezahlt haben.
        </p>
      )}
      {w.neuAnzahl > 0 && <p className="leise">{w.neuAnzahl === 1 ? 'Ein Teil' : `${w.neuAnzahl} Teile`} {w.neuAnzahl === 1 ? 'steht' : 'stehen'} in unserem Katalog und {w.neuAnzahl === 1 ? 'kostet' : 'kosten'} neu {euro(w.neuCent)}.</p>}
    </>
  )
}

function Teilwert({ zustand, position, produkt }: { zustand: Zustand; position: Position; produkt: Produkt }) {
  const { bestand } = zustand
  return (
    <div className="teilwert">
      <BetragFeld
        label={position.menge > 1 ? `Wert für alle ${position.menge}` : 'Wert gebraucht'} nullErlaubt wert={position.privat?.wertCent ?? null}
        onChange={(cent) => zustand.aendere('bestand', setzePrivat(bestand, position.id, { wertCent: cent }))}
      />
      <p className="leise">
        Nachschauen bei {marktplaetze(produkt).map((m, i) => <span key={m.name}>{i > 0 && ' oder '}<a href={m.url} target="_blank" rel="noreferrer">{m.name}</a></span>)}
        {position.teil.art === 'katalog' && produkt.preis && <>. Neu {euro(produkt.preis.cent)}</>}
      </p>
    </div>
  )
}
