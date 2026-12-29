import { useEffect, useState } from 'react'
import { z } from 'zod'
import { fpsTabellen } from '../fps-daten'
import { katalog } from '../katalog'
import { alsAntworten, entwurfSchema, leererEntwurf, mitAntworten, type Entwurf } from '../logik/assistent'
import { empfehle, guenstiger, staerker, type Aenderung, type Schritt, type Welt } from '../logik/empfehlung'
import { setupSchema, type Antworten, type Setup } from '../logik/modell'
import { lade, sichere } from '../speicher'

export const welt: Welt = { katalog, fps: fpsTabellen }

export const THEMEN = ['auto', 'hell', 'dunkel'] as const
export type Thema = (typeof THEMEN)[number]

/** Was der letzte Klick auf "günstiger" oder "stärker" geändert hat */
export type LetzterSchritt = { richtung: 'guenstiger' | 'staerker'; aenderungen: Aenderung[] }

export function useZustand() {
  const [entwurf, setzeEntwurf] = useState<Entwurf>(() => lade('entwurf', entwurfSchema) ?? leererEntwurf)
  const [setup, setzeSetup] = useState<Setup | null>(() => lade('setup', setupSchema))
  const [unmoeglich, setzeUnmoeglich] = useState<string | null>(null)
  const [verlauf, setzeVerlauf] = useState<Setup[]>([])
  const [letzter, setzeLetzten] = useState<LetzterSchritt | null>(null)
  const [thema, setzeThema] = useState<Thema>(() => lade('thema', z.enum(THEMEN)) ?? 'auto')

  useEffect(() => void sichere('entwurf', entwurf), [entwurf])
  useEffect(() => void sichere('setup', setup), [setup])
  useEffect(() => {
    sichere('thema', thema)
    document.documentElement.dataset.thema = thema
  }, [thema])

  function plane(antworten: Antworten) {
    const e = empfehle(antworten, welt)
    setzeVerlauf([])
    setzeLetzten(null)
    setzeUnmoeglich(e.art === 'unmoeglich' ? e.erklaerung : null)
    setzeSetup(e.art === 'ok' ? e.setup : e.art === 'zu-teuer' ? e.guenstigstes : null)
  }

  return {
    entwurf, setup, unmoeglich, letzter, thema, setzeThema,
    aendere: (teil: Partial<Entwurf>) => setzeEntwurf((e) => ({ ...e, ...teil })),
    vonVorne: () => setzeEntwurf(leererEntwurf),

    /** Assistent fertig: aus dem Entwurf ein Setup machen. */
    planeEntwurf() {
      const antworten = alsAntworten(entwurf, katalog)
      if (antworten) plane(antworten)
      return antworten !== null
    },

    /** Streichung oder höheres Budget übernehmen. Der Assistent zeigt danach dieselben Antworten. */
    uebernimm(antworten: Antworten) {
      setzeEntwurf((e) => mitAntworten(e, antworten))
      plane(antworten)
    },

    schalte(richtung: LetzterSchritt['richtung'], schritt: Schritt) {
      if (!setup) return
      setzeVerlauf((v) => [...v, setup])
      setzeSetup(schritt.setup)
      setzeLetzten({ richtung, aenderungen: schritt.aenderungen })
    },

    kannZurueck: verlauf.length > 0,
    zurueck() {
      const vorher = verlauf.at(-1)
      if (!vorher) return
      setzeSetup(vorher)
      setzeVerlauf(verlauf.slice(0, -1))
      setzeLetzten(null)
    },
  }
}

export type Zustand = ReturnType<typeof useZustand>
export const richtungen = { guenstiger, staerker }
