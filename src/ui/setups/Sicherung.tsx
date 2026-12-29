import { useState, type ChangeEvent } from 'react'
import { ersetzeDurch, liesSicherung, machSicherung, nimmDazu, unberuehrt, type Sicherung as Datei } from '../../logik/setups'
import { datum, heute } from '../format'
import { welt, type Zustand } from '../zustand'

/** Eine echte Sicherung hat ein paar Hundert Kilobyte. Alles darüber lesen wir gar nicht erst ein. */
const HOECHSTENS = 5_000_000

function ladeHerunter(inhalt: string, name: string) {
  const url = URL.createObjectURL(new Blob([inhalt], { type: 'application/json' }))
  const link = Object.assign(document.createElement('a'), { href: url, download: name })
  link.click()
  // Safari braucht die Adresse noch einen Moment.
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}

export function Sicherung({ zustand }: { zustand: Zustand }) {
  const { sammlung } = zustand
  const [gelesen, setzeGelesen] = useState<Datei | null>(null)
  const [fehler, setzeFehler] = useState(false)
  const nichtsDa = sammlung.plaene.every(unberuehrt) && sammlung.bestand.positionen.length === 0

  function ersetze(datei: Datei) {
    zustand.aendereAlle(ersetzeDurch(datei), { text: `Die Sicherung vom ${datum(datei.erstellt)} ist geladen.`, fokus: 'titel' })
    setzeGelesen(null)
  }
  function ergaenze(datei: Datei) {
    zustand.aendereAlle(nimmDazu(sammlung, datei, welt), { text: `Die Setups aus der Sicherung vom ${datum(datei.erstellt)} sind dazugekommen.`, fokus: 'titel' })
    setzeGelesen(null)
  }
  async function waehle(e: ChangeEvent<HTMLInputElement>) {
    const datei = e.target.files?.[0]
    // Sonst meldet sich das Feld nicht, wenn man dieselbe Datei noch einmal wählt.
    e.target.value = ''
    if (!datei) return
    const inhalt = datei.size > HOECHSTENS ? null : liesSicherung(await datei.text().catch(() => ''))
    setzeFehler(!inhalt)
    setzeGelesen(null)
    if (inhalt && nichtsDa) ersetze(inhalt)
    else setzeGelesen(inhalt)
  }

  return (
    <section className="sicherung">
      <h2>Sichern und übertragen</h2>
      <p>Deine Setups liegen nur in diesem Browser. Löschst du seine Websitedaten, sind sie weg. Safari kann das auch von selbst tun, wenn du die Seite länger nicht öffnest. Mit einer Datei bist du sicher und bringst alles auf ein anderes Gerät.</p>
      <div className="knoepfe">
        <button type="button" onClick={() => ladeHerunter(machSicherung(sammlung, heute()), `setup-planer-${heute()}.json`)}>Als Datei sichern</button>
        <label className="knopf"><input className="nur-vorlesen" type="file" accept=".json,application/json" onChange={(e) => void waehle(e)} />Datei laden</label>
      </div>
      {fehler && <p className="meldung fehler" role="alert">Das ist keine Sicherung vom Setup-Planer, oder die Datei ist beschädigt. Deine Setups sind unverändert.</p>}
      {gelesen && (
        <div className="meldung nicht-pruefbar" role="alert">
          <p>Sicherung vom {datum(gelesen.erstellt)} mit {gelesen.plaene.map((p) => `„${p.name}“`).join(', ')}.</p>
          <div className="knoepfe">
            <button type="button" onClick={() => ergaenze(gelesen)}>Zu meinen dazunehmen</button>
            <button type="button" onClick={() => ersetze(gelesen)}>Alles hier ersetzen</button>
            <button type="button" className="schlicht" onClick={() => setzeGelesen(null)}>Abbrechen</button>
          </div>
        </div>
      )}
      <p className="leise">In der Datei steht alles, auch Budget, Kaufdaten und Notizen. Zum Herzeigen nimm lieber „Teilen“.</p>
    </section>
  )
}
