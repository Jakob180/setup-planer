import type { Antworten } from '../logik/modell'

const VORLIEBEN: Antworten['vorlieben'] = { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true }

/** Fertige Antworten, damit man die Übersicht ohne Assistent ausprobieren kann */
export const BEISPIELE: { name: string; antworten: Antworten }[] = [
  {
    name: 'Beispiel zum Spielen',
    antworten: {
      budgetCent: 170000, umfang: ['pc', 'monitor', 'tastatur', 'maus', 'headset'], vorhanden: [], zwecke: ['gaming'],
      gaming: { spiele: ['cyberpunk'], aufloesung: 'fhd', zielFps: 144, grafik: 'hoch' }, office: null, vorlieben: VORLIEBEN,
    },
  },
  {
    name: 'Beispiel fürs Büro',
    antworten: {
      budgetCent: 120000, umfang: ['pc', 'monitor', 'tastatur', 'maus'], vorhanden: [], zwecke: ['office'],
      gaming: null, office: { programme: ['browser', 'office'], monitore: 2, stundenProTag: 6 }, vorlieben: VORLIEBEN,
    },
  },
]
