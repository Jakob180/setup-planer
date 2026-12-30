import { useEffect, useRef, useState } from 'react'
import { z } from 'zod'
import { fpsTabellen } from '../fps-daten'
import { katalog } from '../katalog'
import { alsAntworten, entwurfSchema, leererEntwurf, mitAntworten, type Entwurf } from '../logik/assistent'
import { festeFuerPlan, geaendert, leeresSetup, setzeBudget } from '../logik/bauen'
import { bewerte, empfehle, festeAus, fuerBudget, vorhandeneAus, type Welt } from '../logik/empfehlung'
import { euro, type Antworten, type Position, type Setup } from '../logik/modell'
import { aendereSetup, legeAn, offenes, oeffne, type Sammlung } from '../logik/setups'
import { beiFremderAenderung, lade, ladeSammlung, sichere, sichereSammlung } from '../speicher'

export const welt: Welt = { katalog, fps: fpsTabellen }

export const THEMEN = ['auto', 'hell', 'dunkel'] as const
export type Thema = (typeof THEMEN)[number]

/** Der offene Plan oder das, was schon am Tisch steht. Beide sind gewöhnliche Setups. */
export type Art = 'plan' | 'bestand'

/** Was die letzte Änderung getan hat, mit der Möglichkeit, sie zurückzunehmen */
export type Meldung = {
  text: string
  zeilen?: string[]
  /** Positionen, die in der Liste kurz hervorgehoben werden */
  geaendert?: string[]
  /** Dorthin springt der Fokus, wenn es den gedrückten Knopf nicht mehr gibt: eine Position, `leer-<kategorie>` oder `titel` */
  fokus?: string
}

const SCHRITTE_ZURUECK = 50

export function useZustand() {
  const [entwurf, setzeEntwurf] = useState<Entwurf>(() => lade('entwurf', entwurfSchema) ?? leererEntwurf)
  const [stand, setzeStand] = useState<Sammlung>(ladeSammlung)
  const [verlauf, setzeVerlauf] = useState<Sammlung[]>([])
  const [gesichert, setzeGesichert] = useState(true)
  const [meldung, setzeMeldung] = useState<Meldung | null>(null)
  const [unmoeglich, setzeUnmoeglich] = useState<string | null>(null)
  const [thema, setzeThema] = useState<Thema>(() => lade('thema', z.enum(THEMEN)) ?? 'auto')

  useEffect(() => void sichere('entwurf', entwurf), [entwurf])
  // Was gerade erst aus dem Speicher kam, wird nicht zurückgeschrieben. Sonst würden zwei Tabs einander endlos wecken.
  const geladen = useRef<Sammlung | null>(stand)
  useEffect(() => {
    if (stand === geladen.current) return
    // Ab jetzt liegt etwas anderes im Speicher. Kommt der geladene Stand durch "Rückgängig" wieder, muss er gesichert werden.
    geladen.current = null
    setzeGesichert(sichereSammlung(stand))
  }, [stand])
  const offen = useRef(stand.aktiv)
  useEffect(() => { offen.current = stand.aktiv }, [stand.aktiv])
  useEffect(() => beiFremderAenderung(() => {
    const neu = oeffne(ladeSammlung(), offen.current)
    geladen.current = neu
    setzeStand(neu)
    setzeVerlauf([])
    setzeMeldung(null)
  }), [])
  useEffect(() => {
    sichere('thema', thema)
    document.documentElement.dataset.thema = thema
  }, [thema])

  const plan = offenes(stand)

  /** Jede Änderung läuft hier durch, deshalb lässt sich jede zurücknehmen. Kleinigkeiten ändern ohne Meldung. */
  function aendereAlle(neu: Sammlung, m: Meldung | null = null) {
    if (neu === stand) return
    setzeVerlauf((v) => [...v, stand].slice(-SCHRITTE_ZURUECK))
    setzeStand(neu)
    setzeMeldung(m)
    setzeUnmoeglich(null)
  }

  function aendere(art: Art, neu: Setup, m: Meldung | null = null) {
    const alt = art === 'plan' ? plan : stand.bestand
    if (neu !== alt) aendereAlle(aendereSetup(stand, alt.id, neu, welt), m)
  }

  /** `platz` ist der Stand, in dessen offenen Plan das Ergebnis kommt. */
  function plane(antworten: Antworten, feste: Position[], text: string | null, platz = stand): boolean {
    const e = empfehle(antworten, welt, feste)
    if (e.art === 'unmoeglich') {
      setzeMeldung(null)
      setzeUnmoeglich(e.erklaerung)
      return false
    }
    const { id, name } = offenes(platz)
    aendereAlle(aendereSetup(platz, id, { ...(e.art === 'ok' ? e.setup : e.guenstigstes), name }, welt), text ? { text, fokus: 'titel' } : null)
    return true
  }

  return {
    plan, bestand: stand.bestand, sammlung: stand, gesichert, entwurf, meldung, unmoeglich, thema, setzeThema, aendere, aendereAlle,
    aendereEntwurf: (teil: Partial<Entwurf>) => setzeEntwurf((e) => ({ ...e, ...teil })),
    schliesseMeldung: () => setzeMeldung(null),

    /** Zeigt einen anderen Plan. Es ändert sich dabei nichts, deshalb gibt es auch nichts zurückzunehmen. */
    oeffne(id: string) {
      setzeStand(oeffne(stand, id))
      setzeMeldung(null)
      setzeUnmoeglich(null)
    },

    /** Assistent fertig: aus dem Entwurf einen Plan machen. */
    planeEntwurf(): boolean {
      const neu = entwurf.neu && plan.positionen.length > 0
      const feste = festeFuerPlan(neu ? leeresSetup('neu', 'Neu') : plan, stand.bestand, entwurf.vorhanden, entwurf.behalten)
      const antworten = alsAntworten(entwurf, vorhandeneAus(feste, welt))
      if (!antworten) return false
      const platz = neu ? legeAn(stand) : stand
      const text = neu ? `„${offenes(platz).name}“ ist angelegt, „${plan.name}“ ist geblieben, wie es war.` : plan.positionen.length > 0 ? 'Der neue Plan ersetzt den alten.' : null
      const geplant = plane(antworten, feste, text, platz)
      if (geplant) setzeEntwurf((e) => ({ ...e, neu: false }))
      return geplant
    },

    /** Von der Startseite aus kann schon ein Plan offen sein. Der bleibt, das Beispiel kommt als neuer dazu. */
    planeBeispiel(antworten: Antworten) {
      if (plan.positionen.length === 0) return plane(antworten, [], 'Das ist ein Beispiel. Tausch aus, was dir nicht gefällt.')
      const platz = legeAn(stand)
      return plane(antworten, [], `„${offenes(platz).name}“ ist angelegt, „${plan.name}“ ist geblieben, wie es war.`, platz)
    },

    /** Streichung oder höheres Budget übernehmen. Der Assistent zeigt danach dieselben Antworten. */
    uebernimm(antworten: Antworten) {
      setzeEntwurf((e) => mitAntworten(e, antworten))
      plane(antworten, festeAus(plan), 'Neu geplant.')
    },

    /** Anderes Budget: Was nicht festgelegt ist, wird dafür neu ausgesucht. Ohne Assistent ändert sich nur der Betrag. */
    planeFuer(cent: number | null) {
      const neu = cent === null ? null : fuerBudget(plan, cent, welt)
      if (cent === null || !neu?.antworten) return aendere('plan', setzeBudget(plan, cent))
      const { antworten } = neu
      setzeEntwurf((e) => mitAntworten(e, antworten))
      const teile = geaendert(plan, neu)
      const fehltGeld = bewerte(neu, welt).preisCent > cent
      const text = teile.length === 0 ? `Budget auf ${euro(cent)} gesetzt. Die Teile bleiben gleich.`
        : fehltGeld ? `Mit ${euro(cent)} geht es sich nicht ganz aus. Das ist das günstigste Setup, das deine Angaben erfüllt.` : `Für ${euro(cent)} neu zusammengestellt.`
      aendere('plan', neu, { text, geaendert: teile })
    },

    /** Alles, was nicht festgelegt ist, passend zum Rest neu aussuchen */
    planeRest() {
      if (plan.antworten) plane(plan.antworten, festeAus(plan), 'Der Rest ist neu geplant, deine Teile sind geblieben.')
    },

    kannZurueck: verlauf.length > 0,
    zurueck() {
      const vorher = verlauf.at(-1)
      if (!vorher) return
      setzeStand(vorher)
      setzeVerlauf(verlauf.slice(0, -1))
      setzeMeldung({ text: 'Rückgängig gemacht.' })
      setzeUnmoeglich(null)
    },
  }
}

export type Zustand = ReturnType<typeof useZustand>
