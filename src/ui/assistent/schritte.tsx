import type { ComponentType } from 'react'
import { fpsTabellen } from '../../fps-daten'
import { ECKDATEN, type Eckdatum, type Entwurf, type SchrittName, type VorhandenesTeil } from '../../logik/assistent'
import { KATEGORIEN, KATEGORIE_NAMEN, type Kategorie, type UmfangTeil } from '../../logik/modell'
import { Begriff } from '../Begriff'
import { PC_TEILE } from '../format'
import { Einfach, Mehrfach } from './Wahl'

type Props = { entwurf: Entwurf; aendere: (teil: Partial<Entwurf>) => void }

function Budget({ entwurf, aendere }: Props) {
  return (
    <>
      <label className="feld">
        <span>Gesamtbudget in Euro</span>
        <input className="gross" inputMode="decimal" autoComplete="off" placeholder="1.500" value={entwurf.budget} onChange={(e) => aendere({ budget: e.target.value })} />
      </label>
      <Mehrfach<UmfangTeil>
        frage="Was soll darin enthalten sein?"
        hilfe="Was du schon hast, kannst du im nächsten Schritt angeben."
        gewaehlt={entwurf.umfang}
        onChange={(umfang) => aendere({ umfang })}
        optionen={[
          { wert: 'pc', titel: 'PC', text: 'Alle Teile zum Selberbauen' },
          { wert: 'monitor', titel: 'Monitor' },
          { wert: 'tastatur', titel: 'Tastatur' },
          { wert: 'maus', titel: 'Maus' },
          { wert: 'headset', titel: 'Headset', text: 'Kopfhörer mit Mikrofon' },
          { wert: 'betriebssystem', titel: 'Windows', text: 'Ist bei selbst gebauten PCs nicht dabei' },
        ]}
      />
      <p className="leise">Laptops, Tisch, Stuhl, Licht, Netzwerk und Zubehör folgen später.</p>
    </>
  )
}

function Vorhanden({ entwurf, aendere }: Props) {
  const passend = KATEGORIEN.filter((k) => entwurf.umfang.includes((PC_TEILE.includes(k) ? 'pc' : k) as UmfangTeil))
  const gruppen = [
    { frage: 'Rund um den PC', teile: passend.filter((k) => !PC_TEILE.includes(k)) },
    { frage: 'Teile im PC', teile: passend.filter((k) => PC_TEILE.includes(k)) },
  ].filter((g) => g.teile.length > 0)
  const setze = (kategorie: Kategorie, neu: Partial<VorhandenesTeil>) =>
    aendere({ vorhanden: entwurf.vorhanden.map((v) => (v.kategorie === kategorie ? { ...v, ...neu } : v)) })
  return (
    <>
      <p>Hake an, was du weiterverwenden willst. Diese Teile kosten nichts und werden nicht eingeplant. Hast du noch nichts, geh einfach weiter.</p>
      {gruppen.map((g) => (
        <Mehrfach<Kategorie>
          key={g.frage}
          frage={g.frage}
          gewaehlt={entwurf.vorhanden.map((v) => v.kategorie)}
          onChange={(liste) => aendere({ vorhanden: liste.map((kategorie) => entwurf.vorhanden.find((v) => v.kategorie === kategorie) ?? { kategorie, name: '', eckdaten: {} }) })}
          optionen={g.teile.map((k) => ({ wert: k, titel: KATEGORIE_NAMEN[k] }))}
        />
      ))}
      {entwurf.vorhanden.length > 0 && <p>Die Angaben zu deinen Teilen sind freiwillig. Was du leer lässt, können wir nicht prüfen, das Ergebnis zeigt dir dann, wo.</p>}
      {entwurf.vorhanden.filter((v) => passend.includes(v.kategorie)).map((v) => (
        <fieldset key={v.kategorie} className="eckdaten">
          <legend>{KATEGORIE_NAMEN[v.kategorie]}</legend>
          <label className="feld">
            <span>Bezeichnung</span>
            <input value={v.name} maxLength={80} placeholder="Zum Beispiel der Modellname" onChange={(e) => setze(v.kategorie, { name: e.target.value })} />
          </label>
          {ECKDATEN[v.kategorie]?.map((frage) => (
            <EckdatenFeld key={frage.feld} frage={frage} wert={v.eckdaten[frage.feld] ?? ''} onChange={(wert) => setze(v.kategorie, { eckdaten: { ...v.eckdaten, [frage.feld]: wert } })} />
          ))}
        </fieldset>
      ))}
    </>
  )
}

function EckdatenFeld({ frage, wert, onChange }: { frage: Eckdatum; wert: string; onChange: (wert: string) => void }) {
  return (
    <label className="feld">
      <span>{frage.frage}</span>
      {frage.optionen ? (
        <select value={wert} onChange={(e) => onChange(e.target.value)}>
          <option value="">{frage.feld === 'chip' ? 'Anderes Modell oder weiß ich nicht' : 'Weiß ich nicht'}</option>
          {frage.optionen.map((o) => <option key={o.wert} value={o.wert}>{o.text}</option>)}
        </select>
      ) : (
        <span className="mit-einheit"><input inputMode="numeric" value={wert} onChange={(e) => onChange(e.target.value)} /> {frage.einheit}</span>
      )}
      {frage.hilfe && <small>{frage.hilfe}</small>}
    </label>
  )
}

function Zweck({ entwurf, aendere }: Props) {
  return (
    <>
      <Mehrfach
        frage="Du kannst auch beides wählen"
        gewaehlt={entwurf.zwecke}
        onChange={(zwecke) => aendere({ zwecke })}
        optionen={[
          { wert: 'gaming', titel: 'Gaming', text: 'Braucht eine Grafikkarte, sie ist meist das teuerste Teil' },
          { wert: 'office', titel: 'Office', text: 'Schreiben, Surfen, Tabellen, Videoanrufe' },
        ]}
      />
      <p className="leise">Schule und Uni, Programmieren, Video und Foto, Streaming und Server folgen später.</p>
    </>
  )
}

function Gaming({ entwurf: { gaming }, aendere }: Props) {
  const setze = (neu: Partial<Entwurf['gaming']>) => aendere({ gaming: { ...gaming, ...neu } })
  return (
    <>
      <Mehrfach
        frage="Spiele"
        gewaehlt={gaming.spiele}
        onChange={(spiele) => setze({ spiele })}
        optionen={fpsTabellen.spiele.map((s) => ({
          wert: s.id, titel: s.name, text: fpsTabellen.messungen.some((m) => m.spiel === s.id) ? undefined : 'Ohne FPS-Schätzung, dazu fehlen uns Messwerte',
        }))}
      />
      <Einfach
        name="aufloesung" frage={<Begriff name="aufloesung" />} gewaehlt={gaming.aufloesung} onChange={(aufloesung) => setze({ aufloesung })}
        optionen={[
          { wert: 'fhd', titel: 'Full HD', text: 'Günstig und schnell, gut bis 24 Zoll' },
          { wert: 'wqhd', titel: 'WQHD', text: 'Schärfer, gut für 27 Zoll' },
          { wert: 'uhd', titel: '4K', text: 'Am schärfsten, braucht eine teure Grafikkarte' },
        ]}
      />
      <Einfach
        name="fps" frage={<>Gewünschte <Begriff name="fps" /></>} gewaehlt={String(gaming.zielFps)} onChange={(x) => setze({ zielFps: Number(x) })}
        optionen={[
          { wert: '60', titel: '60', text: 'Flüssig, gut für ruhige Spiele' },
          { wert: '100', titel: '100', text: 'Guter Mittelweg' },
          { wert: '144', titel: '144', text: 'Für schnelle Shooter' },
          { wert: '240', titel: '240', text: 'Für Wettkämpfe' },
        ]}
      />
      <Einfach
        name="grafik" frage={<Begriff name="grafikstufe" />} gewaehlt={gaming.grafik} onChange={(grafik) => setze({ grafik })}
        optionen={[
          { wert: 'niedrig', titel: 'Niedrig', text: 'Tempo vor Optik' },
          { wert: 'mittel', titel: 'Mittel' },
          { wert: 'hoch', titel: 'Hoch', text: 'Optik vor Tempo' },
        ]}
      />
    </>
  )
}

function Office({ entwurf: { office }, aendere }: Props) {
  const setze = (neu: Partial<Entwurf['office']>) => aendere({ office: { ...office, ...neu } })
  return (
    <>
      <Mehrfach
        frage="Womit arbeitest du?"
        gewaehlt={office.programme}
        onChange={(programme) => setze({ programme })}
        optionen={[
          { wert: 'browser', titel: 'Browser und Mail' },
          { wert: 'office', titel: 'Word, PowerPoint und Ähnliches' },
          { wert: 'video-anrufe', titel: 'Videoanrufe' },
          { wert: 'grosse-tabellen', titel: 'Sehr große Excel-Dateien', text: 'Brauchen mehr Arbeitsspeicher' },
          { wert: 'viele-gleichzeitig', titel: 'Viele Programme gleichzeitig', text: 'Braucht mehr Arbeitsspeicher und Kerne' },
        ]}
      />
      <Einfach
        name="monitore" frage="Wie viele Monitore?" gewaehlt={String(office.monitore)} onChange={(x) => setze({ monitore: Number(x) })}
        optionen={['1', '2', '3'].map((x) => ({ wert: x, titel: x }))}
      />
      <Einfach
        name="stunden" frage="Wie lange sitzt du am Tag davor?" gewaehlt={String(office.stundenProTag)} onChange={(x) => setze({ stundenProTag: Number(x) })}
        optionen={[
          { wert: '2', titel: 'Bis 3 Stunden' },
          { wert: '4', titel: '4 bis 5 Stunden', text: 'Dann zählt ein höhenverstellbarer Monitor' },
          { wert: '8', titel: '6 Stunden und mehr', text: 'Dann zählt auch ein schärferes Bild' },
        ]}
      />
    </>
  )
}

function Vorlieben({ entwurf: { vorlieben }, aendere }: Props) {
  const setze = (neu: Partial<Entwurf['vorlieben']>) => aendere({ vorlieben: { ...vorlieben, ...neu } })
  const an = (['wlan', 'leise', 'klein'] as const).filter((k) => vorlieben[k])
  return (
    <>
      <Mehrfach
        frage="Der PC soll"
        gewaehlt={an}
        onChange={(liste) => setze({ wlan: liste.includes('wlan'), leise: liste.includes('leise'), klein: liste.includes('klein') })}
        optionen={[
          { wert: 'wlan', titel: 'WLAN haben', text: 'Nur ohne Haken, wenn du ein Netzwerkkabel nimmst' },
          { wert: 'leise', titel: 'leise sein', text: 'Größerer Kühler' },
          { wert: 'klein', titel: 'klein sein', text: 'Das kleinste Gehäuse, in das alles passt' },
        ]}
      />
      <Einfach
        name="rgb" frage={<Begriff name="rgb">RGB-Beleuchtung</Begriff>} gewaehlt={vorlieben.rgb} onChange={(rgb) => setze({ rgb })}
        optionen={[{ wert: 'egal', titel: 'Egal' }, { wert: 'nein', titel: 'Lieber nicht' }, { wert: 'ja', titel: 'Gern' }]}
      />
      <Einfach
        name="farbe" frage="Farbe" hilfe="Ein Wunsch, keine Bedingung. Was nicht passt, zeigen wir dir im Ergebnis." gewaehlt={vorlieben.farbe} onChange={(farbe) => setze({ farbe })}
        optionen={[{ wert: 'egal', titel: 'Egal' }, { wert: 'schwarz', titel: 'Schwarz' }, { wert: 'weiß', titel: 'Weiß' }]}
      />
    </>
  )
}

export const SCHRITTE: Record<SchrittName, ComponentType<Props>> = {
  budget: Budget, vorhanden: Vorhanden, zweck: Zweck, gaming: Gaming, office: Office, vorlieben: Vorlieben,
}
