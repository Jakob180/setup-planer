import { leeresProdukt, type Antworten, type DatenVon, type Kategorie } from '../src/logik/modell'
import type { Teil } from '../src/logik/kompatibilitaet'

/** Ein Teil für Tests: nur die genannten Werte sind bekannt. */
export function teil<K extends Kategorie>(kategorie: K, daten: Partial<DatenVon<K>> = {}, menge = 1): Teil {
  return { produkt: leeresProdukt(kategorie, `Test ${kategorie}`, daten), menge }
}

export const gamingAntworten: Antworten = {
  budgetCent: 150000,
  umfang: ['pc', 'monitor'],
  vorhanden: [],
  zwecke: ['gaming'],
  gaming: { spiele: ['cs2'], aufloesung: 'fhd', zielFps: 144, grafik: 'mittel' },
  office: null,
  schule: null,
  programmieren: null,
  video: null,
  streaming: null,
  server: null,
  vorlieben: { leise: false, klein: false, rgb: 'egal', farbe: 'egal', wlan: false, geraet: 'pc' },
}

export const officeAntworten: Antworten = {
  ...gamingAntworten,
  budgetCent: 90000,
  zwecke: ['office'],
  gaming: null,
  office: { programme: ['browser', 'office'], monitore: 1, stundenProTag: 3 },
}
