import type { Entwurf } from '../assistent'
import type { Setup } from '../modell'

/**
 * Hier gelten dieselben Antworten wie im Assistenten, damit niemand zweimal gefragt wird. Nach Budget und Umfang fragen wir nicht.
 * Für Spiele zählt, was beim jetzigen Setup eingestellt ist, dort stehen auch die FPS dazu.
 * `vorauswahl`: Wer dort Spiele eingestellt hat, muss Gaming nicht extra ankreuzen. Sobald jemand selbst wählt, gilt nur noch das.
 */
export const entwurfFuer = (bestand: Setup, e: Entwurf, vorauswahl = true): Entwurf => ({
  ...e,
  budget: '1',
  umfang: ['pc'],
  zwecke: vorauswahl && e.zwecke.length === 0 && bestand.gaming ? ['gaming'] : e.zwecke,
  gaming: bestand.gaming ?? e.gaming,
  // Ob PC oder Laptop, entscheidet das Setup, nicht der letzte Plan.
  vorlieben: { ...e.vorlieben, geraet: 'pc' },
})
