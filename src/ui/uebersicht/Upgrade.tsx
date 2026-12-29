import { useMemo, useState } from 'react'
import { alsAntworten, pruefeSchritt, waehleZwecke, type Entwurf } from '../../logik/assistent'
import { setzeGaming } from '../../logik/bauen'
import { produktVon } from '../../logik/empfehlung'
import { KATEGORIE_NAMEN, ZWECKE, euro, festeEinheiten, zahl, type Setup, type Zweck } from '../../logik/modell'
import { legeAn, offenes } from '../../logik/setups'
import { entwurfFuer, findeUpgrades, upgradeAlsPlan, type Luecke, type Upgrade as Vorschlag } from '../../logik/upgrade'
import { SCHRITTE } from '../assistent/schritte'
import { BetragFeld } from '../BetragFeld'
import { titelVon } from '../format'
import { geheZu } from '../route'
import { welt, type Zustand } from '../zustand'

const ZWECK: Record<Zweck, string> = {
  gaming: 'Gaming', office: 'Office', schule: 'Schule oder Uni', programmieren: 'Programmieren', video: 'Video und Foto', streaming: 'Streaming', server: 'Server oder NAS',
}

/** Was bringt dem jetzigen Setup als Nächstes am meisten fürs Geld? */
export function Upgrade({ zustand }: { zustand: Zustand }) {
  const { bestand } = zustand
  const [hoechstens, setzeHoechstens] = useState<number | null>(null)
  const [selbstGewaehlt, setzeSelbstGewaehlt] = useState(false)
  const entwurf = useMemo(() => entwurfFuer(bestand, zustand.entwurf, !selbstGewaehlt), [bestand, zustand.entwurf, selbstGewaehlt])
  const antworten = useMemo(() => alsAntworten(entwurf), [entwurf])
  const alle = useMemo(() => antworten && findeUpgrades(bestand, antworten, welt), [bestand, antworten])
  const ergebnis = useMemo(() => (antworten && hoechstens !== null ? findeUpgrades(bestand, antworten, welt, hoechstens) : alle), [alle, bestand, antworten, hoechstens])

  if (bestand.positionen.length === 0) {
    return (
      <section className="text">
        <h1 tabIndex={-1}>Upgrade finden</h1>
        <p>Trag zuerst ein, was du schon hast. Dann rechnen wir aus, welches neue Teil am meisten fürs Geld bringt.</p>
        <p><a href="#/jetzt">Zu deinem jetzigen Setup</a></p>
      </section>
    )
  }

  function aendere(teil: Partial<Entwurf>) {
    // Die Spiele gehören zum jetzigen Setup, damit dort dieselben FPS stehen wie hier.
    if (teil.gaming) zustand.aendere('bestand', setzeGaming(bestand, teil.gaming.spiele.length > 0 ? teil.gaming : null))
    if (teil.zwecke) setzeSelbstGewaehlt(true)
    zustand.aendereEntwurf(teil)
  }
  const offen = entwurf.zwecke.map((z) => pruefeSchritt(z, entwurf)).find((h) => h !== null)

  return (
    <div className="upgrade">
      <div className="einstieg">
        <h1 tabIndex={-1} data-platz="titel">Upgrade finden</h1>
        <p>Welches neue Teil bringt deinem jetzigen Setup am meisten fürs Geld? Sag uns, wofür du es nutzt, dann rechnen wir es aus.</p>
      </div>

      <div className="fragen">
        <fieldset className="umschalter">
          <legend>Wofür nutzt du es?</legend>
          {ZWECKE.map((z) => (
            <label key={z}>
              <input type="checkbox" checked={entwurf.zwecke.includes(z)} onChange={(e) => aendere(waehleZwecke(entwurf, ZWECKE.filter((x) => (x === z ? e.target.checked : entwurf.zwecke.includes(x)))))} />
              <span>{ZWECK[z]}</span>
            </label>
          ))}
        </fieldset>
        {entwurf.zwecke.length > 0 && (
          <div>
            {ZWECKE.filter((z) => entwurf.zwecke.includes(z)).map((z) => {
              const Fragen = SCHRITTE[z]
              return (
                <details key={z}>
                  <summary>{ZWECK[z]}: genauer angeben</summary>
                  <div className="genauer"><Fragen entwurf={entwurf} aendere={aendere} zustand={zustand} nurNutzung /></div>
                </details>
              )
            })}
          </div>
        )}
        <BetragFeld label="Höchstens ausgeben (freiwillig)" wert={hoechstens} onChange={setzeHoechstens} />
      </div>

      {entwurf.zwecke.length === 0 ? <p role="status">Wähl oben mindestens einen Zweck aus.</p>
        : offen ? <p className="hinweis-fehlt" role="status">{offen}</p>
          : ergebnis && <Ergebnis zustand={zustand} upgrades={ergebnis.upgrades} luecken={ergebnis.luecken} hoechstens={hoechstens} ohneGrenze={alle?.upgrades.length ?? 0} />}
    </div>
  )
}

function Ergebnis({ zustand, upgrades, luecken, hoechstens, ohneGrenze }: { zustand: Zustand; upgrades: Vorschlag[]; luecken: Luecke[]; hoechstens: number | null; ohneGrenze: number }) {
  const zuerst = upgrades.filter((u) => u.noetig)
  const rest = upgrades.filter((u) => !u.noetig)
  const meiste = Math.max(...upgrades.map(jeHundert))
  const liste = (us: Vorschlag[]) => <ol>{us.map((u) => <Karte key={u.id} zustand={zustand} upgrade={u} anteil={jeHundert(u) / meiste} />)}</ol>
  return (
    <>
      <p className="nur-vorlesen" role="status">{upgrades.length === 1 ? 'Ein Vorschlag' : `${upgrades.length} Vorschläge`}</p>
      {zuerst.length > 0 && (
        <section>
          <h2>Das reicht für dein Vorhaben nicht</h2>
          {liste(zuerst)}
        </section>
      )}
      {rest.length > 0 && (
        <section>
          <h2>{zuerst.length > 0 ? 'Danach bringt am meisten' : 'Das bringt am meisten'}</h2>
          {liste(rest)}
        </section>
      )}
      {upgrades.length === 0 && <Nichts luecken={luecken.length > 0} hoechstens={hoechstens} ohneGrenze={ohneGrenze} />}
      {luecken.length > 0 && <Luecken bestand={zustand.bestand} luecken={luecken} />}
      {upgrades.length > 0 && (
        <p className="leise">
          Jeder Vorschlag gilt für sich allein. Nimmst du einen, schau danach noch einmal her. Die Punkte vergeben wir nach denselben <a href="https://github.com/Jakob180/setup-planer/blob/main/docs/regeln.md" target="_blank" rel="noreferrer">Regeln</a> wie im Assistenten, FPS sind Schätzungen.
        </p>
      )}
    </>
  )
}

const jeHundert = (u: Vorschlag) => u.punkte / (u.preisCent / 10_000)

function Karte({ zustand, upgrade: u, anteil }: { zustand: Zustand; upgrade: Vorschlag; anteil: number }) {
  const { bestand, sammlung } = zustand
  const altes = (ids: string[]) => ids.flatMap((id) => {
    const position = bestand.positionen.find((p) => p.id === id)
    const produkt = position && produktVon(position, welt)
    return produkt ? [titelVon(produkt)] : []
  }).join(', ')

  function uebernimm() {
    const neu = legeAn(sammlung, upgradeAlsPlan(bestand, u, welt))
    zustand.aendereAlle(neu, { text: `„${offenes(neu).name}“ ist angelegt. Dein jetziges Setup bleibt, wie es ist.` })
    geheZu('')
  }

  return (
    <li>
      <h3>{u.titel}</h3>
      <div className="zahlen">
        <p className="betrag">{euro(u.preisCent)}</p>
        <div className="balken" aria-hidden="true"><span style={{ width: `${Math.max(2, anteil * 100)}%` }} /></div>
        <p className="leise">{zahl(Math.round(jeHundert(u) * 10) / 10)} Punkte je 100 €</p>
      </div>
      <div className="was">
        <ul className="wuensche">{u.nutzen.map((n) => <li key={n}>{festeEinheiten(n)}</li>)}</ul>
        <ul className="kaufen">
          {u.teile.map((t) => (
            <li key={t.kategorie}>
              <p><strong>{t.menge > 1 && `${t.menge} × `}{titelVon(t.produkt)}</strong> <span className="leise">{t.ersetzt.length > 0 ? `statt ${altes(t.ersetzt)}` : 'kommt dazu'}</span></p>
              {t.grund && <p>{KATEGORIE_NAMEN[t.kategorie]} muss mit: {festeEinheiten(t.grund)}</p>}
            </li>
          ))}
        </ul>
        {u.hinweise.length > 0 && (
          <div className="meldung nicht-pruefbar">
            <p><strong>Vor dem Kauf</strong></p>
            {u.hinweise.map((h) => <p key={h}>{festeEinheiten(h)}</p>)}
          </div>
        )}
        <button type="button" onClick={uebernimm} aria-label={`${u.titel}: als Setup übernehmen`}>Als Setup übernehmen</button>
      </div>
    </li>
  )
}

function Nichts({ luecken, hoechstens, ohneGrenze }: { luecken: boolean; hoechstens: number | null; ohneGrenze: number }) {
  if (hoechstens !== null && ohneGrenze > 0) {
    return (
      <section>
        <h2>Für {euro(hoechstens)} lohnt sich nichts</h2>
        <p>{ohneGrenze === 1 ? 'Für mehr Geld gibt es einen Vorschlag.' : `Für mehr Geld gibt es ${ohneGrenze} Vorschläge.`} Leer das Feld „Höchstens ausgeben“, dann siehst du {ohneGrenze === 1 ? 'ihn' : 'sie'}.</p>
      </section>
    )
  }
  return luecken ? (
    <section>
      <h2>Noch kein Vorschlag</h2>
      <p>Bei dem, was wir beurteilen können, lohnt sich nichts Neues. Beim Rest fehlen uns Angaben.</p>
    </section>
  ) : (
    <section>
      <h2>Behalt dein Geld</h2>
      <p>Dein Setup reicht für das, was du damit machst. Kein Teil aus unserem Katalog bringt genug, dass sich der Kauf lohnt.</p>
    </section>
  )
}

/** Erst wenn diese Angaben da sind, können wir ehrlich rechnen. */
function Luecken({ bestand, luecken }: { bestand: Setup; luecken: Luecke[] }) {
  const satz = ({ kategorie, name, felder }: Luecke) => {
    if (name === null) return 'ist nicht eingetragen.'
    if (!felder.includes('chip')) return `: Es ${felder.length === 1 ? 'fehlt' : 'fehlen'} ${und.format(felder.map((f) => ANGABE[f] ?? f))}.`
    return `: Zu ${kategorie === 'cpu' ? 'diesem Prozessor' : 'dieser Grafikkarte'} haben wir keine Messwerte, deshalb schlagen wir weder Prozessor noch Grafikkarte vor.`
  }
  return (
    <section>
      <h2>Das können wir nicht beurteilen</h2>
      <ul className="luecken">
        {luecken.map((l) => <li key={`${l.kategorie} ${l.name}`}><strong>{l.name ?? KATEGORIE_NAMEN[l.kategorie]}</strong>{l.name === null && ' '}{satz(l)}</li>)}
      </ul>
      {(luecken.some((l) => !l.felder.includes('chip')) || bestand.positionen.length < 2) && <p><a href="#/jetzt">In deinem jetzigen Setup nachtragen</a></p>}
    </section>
  )
}

const und = new Intl.ListFormat('de')
const ANGABE: Record<string, string> = {
  kerne: 'die Zahl der Kerne', vramGb: 'die Größe des Grafikspeichers', gbGesamt: 'die Größe', gb: 'die Größe', hz: 'die Hertz-Zahl', aufloesung: 'die Auflösung',
  ramGb: 'die Größe des Arbeitsspeichers', ssdGb: 'die Größe der SSD', breiteCm: 'die Breite', lordose: 'die Angabe zur Rückenstütze', armlehnen: 'die Angabe zu den Armlehnen',
}
