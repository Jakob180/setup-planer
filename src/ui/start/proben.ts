import { leeresSetup, setze } from '../../logik/bauen'
import { empfehle } from '../../logik/empfehlung'
import type { Antworten, Gaming, Setup } from '../../logik/modell'
import { findeUpgrades } from '../../logik/upgrade'
import { BEISPIELE } from '../beispiele'
import { welt } from '../zustand'

/**
 * Die Beispiele der Startseite. Alles kommt aus dem Katalog und den echten Regeln, tests/start.test.ts passt darauf auf.
 * Die Preise ändern sich aber jeden Tag von selbst. Geht dadurch ein Beispiel nicht mehr auf, muss die Seite trotzdem stehen.
 */

/** Das beste Setup für dieses Budget. Reicht das Geld nicht, das günstigste, das die Wünsche erfüllt. */
export function vorschlag(antworten: Antworten, budgetCent: number): Setup {
  const e = empfehle({ ...antworten, budgetCent }, welt)
  if (e.art === 'unmoeglich') return { ...leeresSetup('plan', 'Mein Plan'), budgetCent }
  return e.art === 'ok' ? e.setup : e.guenstigstes
}

/** Eigene Ids, damit die Zeichnung ganz oben nicht mitleuchtet, wenn hier jemand auf ein Teil zeigt. */
function baue(teile: string[]): Setup {
  const setup = teile.reduce((s, produktId) => {
    const { kategorie } = welt.katalog.find((p) => p.id === produktId)!
    return setze(s, { kategorie, teil: { art: 'katalog', produktId } }, welt)
  }, leeresSetup('probe', 'Probe'))
  return { ...setup, positionen: setup.positionen.map((p) => ({ ...p, id: `probe-${p.id}` })) }
}

const PC = ['amd-ryzen-5-9600x', 'asus-b850m-max-gaming-wifi', 'patriot-viper-venom-32gb-ddr5-6000', 'arctic-freezer-36', 'kingston-nv3-1tb', 'asus-prime-850w-gold']

/** Erst eines, in das die Karte nicht passt, dann eines mit genug Platz */
export const GEHAEUSE = ['cooler-master-elite-350', 'be-quiet-pure-base-501-airflow'] as const
export const mitGehaeuse = (id: string): Setup => baue([...PC, 'xfx-swift-rx-9070-xt-weiss', id])

const SPIELE: Gaming = { spiele: ['fortnite', 'gta5', 'cyberpunk'], aufloesung: 'fhd', zielFps: 60, grafik: 'hoch' }
/** Von der schwächsten zur stärksten */
export const KARTEN = ['gainward-rtx-3050-pegasus-6gb', 'asus-dual-rtx-5060-oc', 'asus-dual-rtx-5070-oc'] as const
export const mitKarte = (id: string): Setup => ({ ...baue([...PC, id]), gaming: SPIELE })

/** Ein älterer PC und was ihm am meisten bringt */
export function upgradeBeispiel() {
  const alt = {
    ...baue(['amd-ryzen-5-5600', 'gigabyte-b550m-x-aorus-elite-wifi7', 'gskill-ripjaws-v-32gb-ddr4-3200', 'gainward-rtx-3050-pegasus-6gb', 'kingston-nv3-1tb', 'be-quiet-system-power-11-550w', 'montech-ten-white']),
    gaming: SPIELE,
  }
  return { alt, upgrade: findeUpgrades(alt, { ...BEISPIELE[0]!.antworten, gaming: SPIELE }, welt).upgrades[0] }
}
