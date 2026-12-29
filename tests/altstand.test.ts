import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { fpsTabellen } from '../src/fps-daten'
import { katalog } from '../src/katalog'
import { alsAntworten, entwurfSchema } from '../src/logik/assistent'
import { bewerte, produktVon } from '../src/logik/empfehlung'
import { liesSicherung } from '../src/logik/setups'
import { ausText } from '../src/logik/teilen'
import { entpacke } from '../src/teilen'

/** Echte Daten, erzeugt mit dem Stand aus Phase 3. Nie an neue Felder anpassen, genau darum geht es hier. */
const alt = JSON.parse(readFileSync(new URL('./altstand/phase3.json', import.meta.url), 'utf8')) as {
  sicherung: { plaene: { positionen: unknown[] }[]; bestand: { positionen: unknown[] } }
  linkText: string
  linkCode: string
  entwurf: object
}
const welt = { katalog, fps: fpsTabellen }

test('eine Sicherung aus Phase 3 lässt sich laden, nichts geht verloren', () => {
  const s = liesSicherung(JSON.stringify(alt.sicherung))!
  expect(s).not.toBeNull()
  expect(s.plaene[0]!.positionen).toHaveLength(alt.sicherung.plaene[0]!.positionen.length)
  expect(s.bestand.positionen).toHaveLength(4)
  expect(s.bestand.positionen.find((p) => p.kategorie === 'monitor')?.privat?.notiz).toBe('steht im Zimmer')
  expect(s.plaene[0]!.antworten).toMatchObject({ zwecke: ['gaming'], schule: null, server: null, vorlieben: { geraet: 'pc' } })
})

test('Felder, die später dazukamen, gelten in alten Teilen als unbekannt', () => {
  const s = liesSicherung(JSON.stringify(alt.sicherung))!
  const daten = (k: string) => produktVon(s.bestand.positionen.find((p) => p.kategorie === k)!, welt)!.daten
  expect(daten('mainboard')).toMatchObject({ sataPlaetze: null })
  expect(daten('gehaeuse')).toMatchObject({ festplattenPlaetze: null })
})

test('ein alter Link öffnet sich und lässt sich bewerten', async () => {
  expect(await entpacke(alt.linkCode)).toBe(alt.linkText)
  const s = ausText(alt.linkText)!
  expect(s.name).toBe('Zocken')
  expect(s.positionen.every((p) => produktVon(p, welt))).toBe(true)
  expect(bewerte(s, welt).fps).toHaveLength(1)
})

test('ein halb ausgefüllter Assistent aus Phase 3 geht weiter', () => {
  const e = entwurfSchema.parse(alt.entwurf)
  expect(alsAntworten(e)).toMatchObject({ zwecke: ['gaming'], programmieren: null, vorlieben: { geraet: 'pc' } })
})
