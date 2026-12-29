/** Name und Wohnort trägt der Betreiber selbst ein. Bis dahin steht sichtbar da, dass etwas fehlt. */
const BETREIBER = { name: '', ort: '' }

export function Offenlegung({ repo }: { repo: string }) {
  return (
    <section className="text">
      <h1 tabIndex={-1}>Offenlegung</h1>
      <h2>Betreiber</h2>
      {BETREIBER.name && BETREIBER.ort
        ? <p>{BETREIBER.name}, {BETREIBER.ort}</p>
        : <p className="meldung warnung">Name und Wohnort des Betreibers sind noch nicht eingetragen.</p>}
      <p>Privates Schülerprojekt ohne Einnahmen: keine Werbung, keine bezahlten Links, keine Provisionen. Fragen und Fehler bitte als <a href={`${repo}/issues`}>Meldung auf GitHub</a>.</p>
      <p>Das muss auch so bleiben: Die große Teileliste steht unter einer Lizenz, die nur nicht kommerzielle Nutzung erlaubt. Mehr dazu unter <a href="#/quellen">Daten und Quellen</a>.</p>
      <h2>Deine Daten</h2>
      <p>Antworten und Setup bleiben in deinem Browser auf diesem Gerät. Wir setzen keine Cookies, messen keine Besuche und haben keinen eigenen Server. Löschst du die Websitedaten im Browser, ist alles weg.</p>
      <p>Die Seite liegt bei GitHub Pages. GitHub verarbeitet beim Aufruf technische Daten wie deine IP-Adresse. Was dort gilt, steht in der <a href="https://docs.github.com/de/site-policy/privacy-policies/github-general-privacy-statement">Datenschutzerklärung von GitHub</a>.</p>
      <h2>Preise und Marken</h2>
      <p>Preise sind Momentaufnahmen und können sich geändert haben. Es gilt immer der Preis im Shop. Produktnamen gehören ihren jeweiligen Herstellern, wir stehen mit keinem in Verbindung.</p>
    </section>
  )
}
