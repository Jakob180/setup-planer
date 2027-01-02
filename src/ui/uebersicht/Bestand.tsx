import { bestandswert, marktplaetze, setzePrivat } from '../../logik/bauen'
import { euro, type Position, type Produkt, type Setup } from '../../logik/modell'
import { neupreis, neupreise, type Neupreis } from '../../logik/vergleichspreis'
import { useMarkt } from '../../markt'
import { BetragFeld } from '../BetragFeld'
import { datum, useZaehler } from '../format'
import { geheZu } from '../route'
import { welt, type Zustand } from '../zustand'
import { Uebersicht } from './Uebersicht'

/** Was schon am Tisch steht: Passt es zusammen, was kann es, was ist es noch wert? */
export function Bestand({ zustand }: { zustand: Zustand }) {
  const { bestand } = zustand
  const markt = useMarkt()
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
          <p>Tipp auf ein Plus und such dein Teil. Danach siehst du, ob alles zusammenpasst, wie gut Spiele darauf laufen und was es heute neu kostet.</p>
          <p className="leise">Welche Teile in deinem PC stecken, zeigt Windows im Task-Manager unter „Leistung“. Alles bleibt auf deinem Gerät.</p>
        </div>
      )}
      zahlen={({ setup }) => !leer && (
        <div className="kosten">
          <Wert bestand={setup} markt={markt} />
          <div className="knoepfe">
            <a className="knopf haupt" href="#/upgrade">Upgrade finden</a>
            <button type="button" onClick={weiterplanen}>Mit diesen Teilen neu planen</button>
          </div>
        </div>
      )}
      zusatz={(position, produkt) => <Teilwert zustand={zustand} position={position} produkt={produkt} markt={markt} />}
    />
  )
}

/** Ein Neupreis ist kein Gebrauchtwert. Deshalb stehen beide getrennt da, und der Gebrauchtwert kommt nur vom Nutzer. */
function Wert({ bestand, markt }: { bestand: Setup; markt: ReturnType<typeof useMarkt> }) {
  const neu = neupreise(bestand, typeof markt === 'string' ? null : markt, welt)
  const summe = useZaehler(neu.summeCent)
  const w = bestandswert(bestand)
  const mitWert = bestand.positionen.length - w.ohneWert
  return (
    <>
      {markt === 'laedt' ? <p>Die Neupreise werden geladen …</p> : neu.mit > 0 && (
        <>
          <p>Neu kostet das heute</p>
          <p className="preis"><span aria-hidden="true">{euro(summe)}</span><span className="nur-vorlesen" aria-live="polite">{euro(neu.summeCent)}</span></p>
        </>
      )}
      {markt === 'fehler' && <p>Die Neupreise lassen sich gerade nicht laden. Versuch es später noch einmal.</p>}
      {typeof markt !== 'string' && (
        <p>
          {neu.stand && `Preise vom ${datum(neu.stand)}. Gibt es ein Teil nicht mehr, zählt ein vergleichbares neues. Gebraucht bekommst du normalerweise weniger. `}
          {neu.ohne > 0 && (neu.ohne === 1 ? 'Für ein Teil haben wir keinen Neupreis.' : `Für ${neu.ohne} Teile haben wir keinen Neupreis.`)}
        </p>
      )}
      {mitWert > 0
        ? <p>Gebraucht ist es nach deinen Angaben <strong>{euro(w.wertCent)}</strong> wert. {w.ohneWert > 0 && (w.ohneWert === 1 ? 'Bei einem Teil fehlt der Wert noch.' : `Bei ${w.ohneWert} Teilen fehlt der Wert noch.`)}</p>
        : <p className="leise">Was es gebraucht wert ist, kannst du bei jedem Teil eintragen.</p>}
    </>
  )
}

function Teilwert({ zustand, position, produkt, markt }: { zustand: Zustand; position: Position; produkt: Produkt; markt: ReturnType<typeof useMarkt> }) {
  const { bestand } = zustand
  const neu = neupreis(produkt, typeof markt === 'string' ? null : markt, welt.fps)
  return (
    <>
      {/* Solange die Neupreise fehlen, wissen wir nur etwas über Teile aus dem Katalog. */}
      {(neu || typeof markt !== 'string') && <Neu preis={neu} jeStueck={position.menge > 1} />}
      <div className="teilwert">
        <BetragFeld
          label={position.menge > 1 ? `Wert für alle ${position.menge}` : 'Wert gebraucht'} nullErlaubt wert={position.privat?.wertCent ?? null}
          onChange={(cent) => zustand.aendere('bestand', setzePrivat(bestand, position.id, { wertCent: cent }))}
        />
        <p className="leise">
          Nachschauen bei {marktplaetze(produkt).map((m, i) => <span key={m.name}>{i > 0 && ' oder '}<a href={m.url} target="_blank" rel="noreferrer">{m.name}</a></span>)}
        </p>
      </div>
    </>
  )
}

function Neu({ preis, jeStueck }: { preis: Neupreis | null; jeStueck: boolean }) {
  if (!preis) return <p className="leise">Dafür haben wir keinen Neupreis.</p>
  const stueck = jeStueck && ' pro Stück'
  return preis.name === null
    ? <p>Neu: <a href={preis.url} target="_blank" rel="noreferrer">{euro(preis.cent)}</a>{stueck}</p>
    : <p>Vergleichbar neu: ab {euro(preis.cent)}{stueck} (<a href={preis.url} target="_blank" rel="noreferrer">{preis.name}</a>)</p>
}
