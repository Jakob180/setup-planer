import grafikkarten from '../daten/fps/grafikkarten.json'
import messungen from '../daten/fps/messungen.json'
import prozessoren from '../daten/fps/prozessoren.json'
import spiele from '../daten/fps/spiele.json'
import { fpsTabellenSchema, type FpsTabellen } from './logik/fps'

export const fpsTabellen: FpsTabellen = fpsTabellenSchema.parse({
  spiele,
  messungen,
  karten: grafikkarten.karten,
  prozessoren: prozessoren.prozessoren,
  grenzenQuellen: prozessoren.grenzenQuellen,
  indexQuellen: { karten: grafikkarten.quelle, prozessoren: prozessoren.quelle },
})
