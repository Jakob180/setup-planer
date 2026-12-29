import { useEffect, useState } from 'react'
import { z } from 'zod'
import { fpsTabellen } from '../fps-daten'
import { katalog } from '../katalog'
import { alsAntworten, entwurfSchema, leererEntwurf, mitAntworten, type Entwurf } from '../logik/assistent'
import { festeFuerPlan, gleicheAb, leeresSetup } from '../logik/bauen'
import { empfehle, festeAus, vorhandeneAus, type Welt } from '../logik/empfehlung'
import { setupSchema, type Antworten, type Position, type Setup } from '../logik/modell'
import { lade, sichere } from '../speicher'

export const welt: Welt = { katalog, fps: fpsTabellen }

export const THEMEN = ['auto', 'hell', 'dunkel'] as const
export type Thema = (typeof THEMEN)[number]

/** Der Plan und das, was schon am Tisch steht. Beide sind gewöhnliche Setups. */
export type Stand = { plan: Setup; bestand: Setup }
export type Art = keyof Stand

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
  const [stand, setzeStand] = useState<Stand>(() => ({
    plan: lade('setup', setupSchema) ?? leeresSetup('plan', 'Mein Plan'),
    bestand: lade('bestand', setupSchema) ?? leeresSetup('bestand', 'Jetziges Setup'),
  }))
  const [verlauf, setzeVerlauf] = useState<Stand[]>([])
  const [meldung, setzeMeldung] = useState<Meldung | null>(null)
  const [unmoeglich, setzeUnmoeglich] = useState<string | null>(null)
  const [thema, setzeThema] = useState<Thema>(() => lade('thema', z.enum(THEMEN)) ?? 'auto')

  useEffect(() => void sichere('entwurf', entwurf), [entwurf])
  useEffect(() => void sichere('setup', stand.plan), [stand.plan])
  useEffect(() => void sichere('bestand', stand.bestand), [stand.bestand])
  useEffect(() => {
    sichere('thema', thema)
    document.documentElement.dataset.thema = thema
  }, [thema])

  /** Jede Änderung läuft hier durch, deshalb lässt sich jede zurücknehmen. Kleinigkeiten ändern ohne Meldung. */
  function aendere(art: Art, neu: Setup, m: Meldung | null = null) {
    if (neu === stand[art]) return
    setzeVerlauf((v) => [...v, stand].slice(-SCHRITTE_ZURUECK))
    setzeStand(art === 'plan' ? { ...stand, plan: neu } : { bestand: neu, plan: gleicheAb(stand.plan, neu, welt) })
    setzeMeldung(m)
    setzeUnmoeglich(null)
  }

  function plane(antworten: Antworten, feste: Position[], text: string | null): boolean {
    const e = empfehle(antworten, welt, feste)
    if (e.art === 'unmoeglich') {
      setzeMeldung(null)
      setzeUnmoeglich(e.erklaerung)
      return false
    }
    aendere('plan', e.art === 'ok' ? e.setup : e.guenstigstes, text ? { text, fokus: 'titel' } : null)
    return true
  }

  return {
    ...stand, entwurf, meldung, unmoeglich, thema, setzeThema, aendere,
    aendereEntwurf: (teil: Partial<Entwurf>) => setzeEntwurf((e) => ({ ...e, ...teil })),
    schliesseMeldung: () => setzeMeldung(null),

    /** Assistent fertig: aus dem Entwurf einen Plan machen. */
    planeEntwurf(): boolean {
      const feste = festeFuerPlan(stand.plan, stand.bestand, entwurf.vorhanden, entwurf.behalten)
      const antworten = alsAntworten(entwurf, vorhandeneAus(feste, welt))
      return antworten !== null && plane(antworten, feste, stand.plan.positionen.length ? 'Der neue Plan ersetzt den alten.' : null)
    },

    planeBeispiel: (antworten: Antworten) => plane(antworten, [], 'Das ist ein Beispiel. Tausch aus, was dir nicht gefällt.'),

    /** Streichung oder höheres Budget übernehmen. Der Assistent zeigt danach dieselben Antworten. */
    uebernimm(antworten: Antworten) {
      setzeEntwurf((e) => mitAntworten(e, antworten))
      plane(antworten, festeAus(stand.plan), 'Neu geplant.')
    },

    /** Alles, was nicht festgelegt ist, passend zum Rest neu aussuchen */
    planeRest() {
      if (stand.plan.antworten) plane(stand.plan.antworten, festeAus(stand.plan), 'Der Rest ist neu geplant, deine Teile sind geblieben.')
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
