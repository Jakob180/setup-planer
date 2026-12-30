import type { Antworten } from '../logik/modell'

const VORLIEBEN: Antworten['vorlieben'] = { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: true, geraet: 'pc' }
const NICHTS = { gaming: null, office: null, schule: null, programmieren: null, video: null, streaming: null, server: null }

/** Fertige Antworten, damit man die Übersicht ohne Assistent ausprobieren kann */
export const BEISPIELE: { name: string; kurz: string; antworten: Antworten }[] = [
  {
    name: 'Beispiel zum Spielen',
    kurz: 'Spielen',
    antworten: {
      budgetCent: 170000, umfang: ['pc', 'monitor', 'tastatur', 'maus', 'headset'], vorhanden: [], zwecke: ['gaming'],
      ...NICHTS, gaming: { spiele: ['cyberpunk'], aufloesung: 'fhd', zielFps: 144, grafik: 'hoch' }, vorlieben: VORLIEBEN,
    },
  },
  {
    name: 'Beispiel fürs Büro',
    kurz: 'Büro',
    antworten: {
      budgetCent: 120000, umfang: ['pc', 'monitor', 'tastatur', 'maus'], vorhanden: [], zwecke: ['office'],
      ...NICHTS, office: { programme: ['browser', 'office'], monitore: 2, stundenProTag: 6 }, vorlieben: VORLIEBEN,
    },
  },
  {
    name: 'Beispiel für die Schule',
    kurz: 'Schule',
    antworten: {
      budgetCent: 100000, umfang: ['pc', 'maus', 'tasche', 'betriebssystem'], vorhanden: [], zwecke: ['schule'],
      ...NICHTS, schule: { faecher: ['texte', 'programmieren'], unterwegs: true }, vorlieben: { ...VORLIEBEN, geraet: 'laptop' },
    },
  },
]
