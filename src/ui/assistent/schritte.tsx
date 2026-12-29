import type { ComponentType } from 'react'
import { fpsTabellen } from '../../fps-daten'
import { fragtNachGeraet, nurNas, plantPc, setzeUnterwegs, waehleZwecke, type Entwurf, type SchrittName } from '../../logik/assistent'
import { produktVon } from '../../logik/empfehlung'
import { istGekauft } from '../../logik/kauf'
import { KATEGORIE_NAMEN, MEHRFACH, SPEICHER_TB, type Position, type UmfangTeil } from '../../logik/modell'
import { Begriff } from '../Begriff'
import { platzName, titelVon } from '../format'
import { ALLE_GRUPPEN } from '../gruppen'
import { waehlen } from '../route'
import { welt, type Zustand } from '../zustand'
import { Einfach, Mehrfach } from './Wahl'

type Props = {
  entwurf: Entwurf; aendere: (teil: Partial<Entwurf>) => void; zustand: Zustand
  /** Beim Upgrade geht es nur darum, was das Setup können soll, nicht darum, was gekauft wird. */
  nurNutzung?: boolean
}

function Budget({ entwurf, aendere, zustand: { plan } }: Props) {
  return (
    <>
      {plan.positionen.length > 0 && (
        <Einfach<'offen' | 'neu'>
          name="ziel" frage="Welches Setup soll entstehen?" gewaehlt={entwurf.neu ? 'neu' : 'offen'} onChange={(wahl) => aendere({ neu: wahl === 'neu' })}
          optionen={[
            { wert: 'offen', titel: `„${plan.name}“ neu planen`, text: 'Der alte Stand lässt sich danach zurückholen' },
            { wert: 'neu', titel: 'Ein neues Setup anlegen', text: `„${plan.name}“ bleibt, wie es ist` },
          ]}
        />
      )}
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
          { wert: 'pc', titel: 'Rechner', text: 'PC zum Selberbauen oder Laptop, das fragen wir später' },
          { wert: 'monitor', titel: 'Monitor' },
          { wert: 'tastatur', titel: 'Tastatur' },
          { wert: 'maus', titel: 'Maus' },
          { wert: 'headset', titel: 'Headset', text: 'Kopfhörer mit Mikrofon' },
          { wert: 'betriebssystem', titel: 'Windows', text: 'Ist bei selbst gebauten PCs nicht dabei' },
        ]}
      />
      <Mehrfach<UmfangTeil>
        frage="Und rundherum?"
        gewaehlt={entwurf.umfang}
        onChange={(umfang) => aendere({ umfang })}
        optionen={[
          { wert: 'tisch', titel: 'Tisch' },
          { wert: 'stuhl', titel: 'Stuhl' },
          { wert: 'licht', titel: 'Licht' },
          { wert: 'lautsprecher', titel: 'Lautsprecher' },
          { wert: 'mikrofon', titel: 'Mikrofon', text: 'Besserer Ton als mit einem Headset' },
          { wert: 'webcam', titel: 'Webcam' },
          { wert: 'netzwerk', titel: 'WLAN-Router', text: 'Meist hast du schon einen vom Internetanbieter' },
          { wert: 'tasche', titel: 'Tasche oder Rucksack', text: 'Für den Laptop' },
        ]}
      />
    </>
  )
}

function Vorhanden({ entwurf, aendere, zustand: { plan, bestand } }: Props) {
  const namenVon = (positionen: Position[]) => positionen.map((p) => produktVon(p, welt)).filter((p) => p !== null).map(titelVon)
  const namen = entwurf.neu ? [] : namenVon(plan.positionen.filter((p) => p.status === 'will' && p.fixiert))
  const gekauft = entwurf.neu ? [] : namenVon(plan.positionen.filter(istGekauft))
  const frei = (k: Position['kategorie']) => MEHRFACH.includes(k) || !bestand.positionen.some((p) => p.kategorie === k)
  return (
    <>
      {bestand.positionen.length > 0 && (
        <Mehrfach
          frage="Was willst du weiterverwenden?" hilfe="Diese Teile kosten nichts, und alles andere wird passend dazu ausgesucht."
          gewaehlt={entwurf.vorhanden} onChange={(vorhanden) => aendere({ vorhanden })}
          optionen={bestand.positionen.flatMap((p) => {
            const teil = produktVon(p, welt)
            return teil ? [{ wert: p.id, titel: titelVon(teil), text: platzName(p, bestand) }] : []
          })}
        />
      )}
      <fieldset>
        <legend>{bestand.positionen.length > 0 ? 'Noch etwas eintragen' : 'Teil eintragen'}</legend>
        <p className="leise">{bestand.positionen.length > 0 ? 'Es steht danach auch in deinem jetzigen Setup.' : 'Hast du noch nichts, geh einfach weiter.'}</p>
        {ALLE_GRUPPEN.map(({ name, kategorien }) => kategorien.some(frei) && (
          <div key={name} className="eintragen">
            <h2>{name}</h2>
            <div className="knoepfe">
              {kategorien.filter(frei).map((k) => <a key={k} className="knopf klein" href={waehlen('assistent/vorhanden', k)}>{KATEGORIE_NAMEN[k]}</a>)}
            </div>
          </div>
        ))}
      </fieldset>
      {gekauft.length > 0 && <p>Schon bestellt oder gekauft und deshalb fix im Plan: {gekauft.join(', ')}.</p>}
      {namen.length > 0 && (
        <Mehrfach
          frage="Teile, die du im Plan selbst gewählt hast" gewaehlt={entwurf.behalten ? ['behalten'] : []} onChange={(liste) => aendere({ behalten: liste.length > 0 })}
          optionen={[{ wert: 'behalten', titel: 'Stehen lassen', text: namen.join(', ') }]}
        />
      )}
    </>
  )
}

function Zweck({ entwurf, aendere }: Props) {
  return (
    <Mehrfach
      frage="Du kannst auch mehreres wählen"
      gewaehlt={entwurf.zwecke}
      onChange={(zwecke) => aendere(waehleZwecke(entwurf, zwecke))}
      optionen={[
        { wert: 'gaming', titel: 'Gaming', text: 'Braucht eine Grafikkarte, sie ist meist das teuerste Teil' },
        { wert: 'office', titel: 'Office', text: 'Schreiben, Surfen, Tabellen, Videoanrufe' },
        { wert: 'schule', titel: 'Schule oder Uni', text: 'Hausübungen, Referate, Projekte' },
        { wert: 'programmieren', titel: 'Programmieren', text: 'Websites, Apps, Spiele oder KI' },
        { wert: 'video', titel: 'Video und Foto', text: 'Bilder bearbeiten, Videos schneiden' },
        { wert: 'streaming', titel: 'Streaming', text: 'Live senden, zum Beispiel auf Twitch' },
        { wert: 'server', titel: 'Server oder NAS', text: 'Speicher und Dienste für zu Hause, die immer laufen' },
      ]}
    />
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
      <Arbeitsplatz gewaehlt={office} onChange={setze} />
    </>
  )
}

/** Dieselben zwei Fragen bei Office und beim Programmieren. Sind beide gewählt, kommen sie nur einmal. */
function Arbeitsplatz({ gewaehlt, onChange }: { gewaehlt: { monitore: number; stundenProTag: number }; onChange: (neu: { monitore?: number; stundenProTag?: number }) => void }) {
  return (
    <>
      <Einfach
        name="monitore" frage="Wie viele Monitore?" gewaehlt={String(gewaehlt.monitore)} onChange={(x) => onChange({ monitore: Number(x) })}
        optionen={['1', '2', '3'].map((x) => ({ wert: x, titel: x }))}
      />
      <Einfach
        name="stunden" frage="Wie lange sitzt du am Tag davor?" gewaehlt={String(gewaehlt.stundenProTag)} onChange={(x) => onChange({ stundenProTag: Number(x) })}
        optionen={[
          { wert: '2', titel: 'Bis 3 Stunden' },
          { wert: '4', titel: '4 bis 5 Stunden', text: 'Dann zählt ein höhenverstellbarer Monitor' },
          { wert: '8', titel: '6 Stunden und mehr', text: 'Dann zählt auch ein schärferes Bild' },
        ]}
      />
    </>
  )
}

type JaNein = 'ja' | 'nein'

function Schule({ entwurf, aendere }: Props) {
  const { schule } = entwurf
  return (
    <>
      <Mehrfach
        frage="Das mache ich damit"
        gewaehlt={schule.faecher}
        onChange={(faecher) => aendere({ schule: { ...schule, faecher } })}
        optionen={[
          { wert: 'texte', titel: 'Schreiben, Recherche, Referate' },
          { wert: 'programmieren', titel: 'Programmieren' },
          { wert: 'medien', titel: 'Bilder und Videos', text: 'Braucht mehr Arbeitsspeicher und Platz' },
          { wert: 'cad', titel: 'CAD und 3D', text: 'Zum Beispiel Inventor oder Fusion. Braucht eine eigene Grafikkarte' },
        ]}
      />
      <Einfach<JaNein>
        name="unterwegs" frage="Nimmst du den Rechner jeden Tag mit?" gewaehlt={schule.unterwegs ? 'ja' : 'nein'} onChange={(x) => aendere(setzeUnterwegs(entwurf, x === 'ja'))}
        optionen={[
          { wert: 'ja', titel: 'Ja, fast jeden Tag', text: 'Dann planen wir einen leichten Laptop mit langer Akkulaufzeit' },
          { wert: 'nein', titel: 'Nein, er steht daheim' },
        ]}
      />
    </>
  )
}

function Programmieren({ entwurf: { programmieren, zwecke }, aendere }: Props) {
  const setze = (neu: Partial<Entwurf['programmieren']>) => aendere({ programmieren: { ...programmieren, ...neu } })
  return (
    <>
      <Mehrfach
        frage="Richtung"
        gewaehlt={programmieren.arten}
        onChange={(arten) => setze({ arten })}
        optionen={[
          { wert: 'web', titel: 'Websites und Skripte', text: 'Läuft auf fast jedem Rechner' },
          { wert: 'apps', titel: 'Apps und große Projekte', text: 'Android Studio, Visual Studio, IntelliJ' },
          { wert: 'spiele', titel: 'Spiele', text: 'Unity oder Unreal. Braucht eine Grafikkarte' },
          { wert: 'container', titel: 'Docker und virtuelle Maschinen', text: 'Braucht viel Arbeitsspeicher' },
          { wert: 'ki', titel: 'KI-Modelle am eigenen Rechner', text: 'Braucht eine NVIDIA-Karte mit viel Speicher' },
        ]}
      />
      {!zwecke.includes('office') && <Arbeitsplatz gewaehlt={programmieren} onChange={setze} />}
    </>
  )
}

function Video({ entwurf: { video }, aendere }: Props) {
  return (
    <Mehrfach
      frage="Das bearbeite ich"
      gewaehlt={video.arten}
      onChange={(arten) => aendere({ video: { arten } })}
      optionen={[
        { wert: 'foto', titel: 'Fotos', text: 'Zum Beispiel Lightroom, Photoshop oder GIMP' },
        { wert: 'video-fhd', titel: 'Videos in Full HD', text: 'Braucht eine Grafikkarte' },
        { wert: 'video-4k', titel: 'Videos in 4K', text: 'Braucht viele Kerne, viel Speicher und eine starke Grafikkarte' },
      ]}
    />
  )
}

function Streaming({ entwurf: { streaming, umfang }, aendere, nurNutzung }: Props) {
  return (
    <>
      <Einfach<JaNein>
        name="kamera" frage="Sieht man dich im Stream?" gewaehlt={streaming.kamera ? 'ja' : 'nein'} onChange={(x) => aendere({ streaming: { kamera: x === 'ja' } })}
        optionen={[
          { wert: 'ja', titel: 'Ja, mit Kamera' },
          { wert: 'nein', titel: 'Nein, nur Bildschirm und Stimme' },
        ]}
      />
      {!nurNutzung && (
        <Mehrfach<UmfangTeil>
          frage="Was brauchst du dafür noch?" hilfe="Es zählt dann zum Gesamtbudget."
          gewaehlt={umfang}
          onChange={(neu) => aendere({ umfang: neu })}
          optionen={[
            { wert: 'mikrofon', titel: 'Mikrofon', text: 'Guter Ton ist wichtiger als ein gutes Bild' },
            { wert: 'webcam', titel: 'Webcam' },
            { wert: 'licht', titel: 'Licht', text: streaming.kamera ? 'Eine Videoleuchte, damit man dich gut sieht' : undefined },
          ]}
        />
      )}
    </>
  )
}

function Server({ entwurf, aendere, nurNutzung }: Props) {
  const { server } = entwurf
  const setze = (neu: Partial<Entwurf['server']>) => aendere({ server: { ...server, ...neu } })
  return (
    <>
      <Mehrfach
        frage="Dienste"
        gewaehlt={server.dienste}
        onChange={(dienste) => setze({ dienste })}
        optionen={[
          { wert: 'dateien', titel: 'Dateien ablegen', text: 'Von allen Geräten im Haus erreichbar' },
          { wert: 'backup', titel: 'Backups', text: 'Sicherungskopien von PC und Handy' },
          { wert: 'medien', titel: 'Filme und Musik abspielen', text: 'Zum Beispiel Jellyfin oder Plex' },
          { wert: 'smart-home', titel: 'Smart Home', text: 'Zum Beispiel Home Assistant' },
          { wert: 'container', titel: 'Eigene Dienste mit Docker' },
          { wert: 'spieleserver', titel: 'Spieleserver', text: 'Zum Beispiel für Minecraft' },
        ]}
      />
      <Einfach
        name="speicher" frage="Wie viel Speicherplatz brauchst du?" gewaehlt={String(server.speicherTb)} onChange={(x) => setze({ speicherTb: SPEICHER_TB.find((tb) => String(tb) === x)! })}
        optionen={[
          { wert: '2', titel: '2 TB', text: 'Dokumente und Fotos' },
          { wert: '4', titel: '4 TB', text: 'Dazu Backups von mehreren Geräten' },
          { wert: '8', titel: '8 TB', text: 'Dazu eine Filmsammlung' },
          { wert: '12', titel: '12 TB', text: 'Viel Videomaterial' },
        ]}
      />
      <Einfach<JaNein>
        name="ausfall" frage="Was, wenn eine Festplatte kaputtgeht?" gewaehlt={server.ausfallsicher ? 'ja' : 'nein'} onChange={(x) => setze({ ausfallsicher: x === 'ja' })}
        optionen={[
          { wert: 'ja', titel: 'Alles soll weiterlaufen', text: 'Dafür speichern zwei Festplatten dasselbe. Ein Backup ersetzt das nicht' },
          { wert: 'nein', titel: 'Eine Festplatte genügt', text: 'Günstiger, aber dann sind die Dateien darauf weg' },
        ]}
      />
      <Einfach
        name="stromverbrauch" frage="Wie viel Strom darf er brauchen?" hilfe="Ein Server läuft Tag und Nacht." gewaehlt={server.geraet} onChange={(geraet) => setze({ geraet })}
        optionen={[
          { wert: 'nas', titel: 'Wenig', text: 'Ein eigenes NAS, klein und sparsam' },
          { wert: 'pc', titel: 'Das ist egal', text: 'Der PC übernimmt das und muss dafür immer laufen' },
        ]}
      />
      {!nurNutzung && nurNas(entwurf) && <p className="leise">Ein NAS arbeitet für sich allein. PC, Monitor und was sonst zum Rechner gehört, lassen wir deshalb weg.</p>}
    </>
  )
}

function Vorlieben({ entwurf, aendere }: Props) {
  const { vorlieben, zwecke, server } = entwurf
  const setze = (neu: Partial<Entwurf['vorlieben']>) => aendere({ vorlieben: { ...vorlieben, ...neu } })
  const an = (['wlan', 'leise', 'klein'] as const).filter((k) => vorlieben[k])
  const laptop = fragtNachGeraet(entwurf) && vorlieben.geraet === 'laptop'
  return (
    <>
      {fragtNachGeraet(entwurf) && (
        <Einfach
          name="geraet" frage="PC oder Laptop?" gewaehlt={vorlieben.geraet} onChange={(geraet) => setze({ geraet })}
          optionen={[
            { wert: 'pc', titel: 'PC zum Selberbauen', text: 'Mehr Leistung fürs Geld, und jedes Teil lässt sich später tauschen' },
            { wert: 'laptop', titel: 'Laptop', text: 'Zum Mitnehmen, Bildschirm und Tastatur sind dabei' },
          ]}
        />
      )}
      {laptop && zwecke.includes('gaming') && <p className="leise">Für Laptops schätzen wir keine FPS. Dieselbe Grafikkarte ist dort je nach Kühlung und Strom unterschiedlich schnell.</p>}
      {laptop && zwecke.includes('server') && server.geraet === 'pc' && <p className="leise">Ein Laptop taugt nicht als Server, der immer läuft. Dafür planen wir ein NAS ein.</p>}
      {plantPc(entwurf) && (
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
      )}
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
  budget: Budget, vorhanden: Vorhanden, zweck: Zweck, vorlieben: Vorlieben,
  gaming: Gaming, office: Office, schule: Schule, programmieren: Programmieren, video: Video, streaming: Streaming, server: Server,
}
