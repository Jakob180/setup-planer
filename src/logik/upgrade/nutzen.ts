import type { Bedarf, Platz } from '../bedarf'
import { schaetzeFps, type FpsTabellen } from '../fps'
import { AUFLOESUNGEN, AUFLOESUNG_NAMEN, WEBCAM_NAMEN, speicherGroesse, zahl, type DatenVon, type Gaming, type Kategorie, type Produkt, type ProduktVon, type Spiel } from '../modell'

/** Ein Teil mit der Anzahl, in der es im Setup steckt */
export type Bestandteil = { produkt: Produkt; menge: number }

export const erstes = <K extends Kategorie>(teile: Bestandteil[], k: K) =>
  teile.find((t) => t.produkt.kategorie === k)?.produkt as ProduktVon<K> | undefined

/** Mehrere Kits oder SSDs zählen zusammen. `null`, sobald eine Größe unbekannt ist. */
export function gesamtGb(teile: Bestandteil[], k: 'ram' | 'ssd'): number | null {
  let summe = 0
  for (const { produkt: p, menge } of teile) {
    if (p.kategorie !== k) continue
    const gb = p.kategorie === 'ram' ? p.daten.gbGesamt : p.kategorie === 'ssd' ? p.daten.gb : null
    if (gb === null) return null
    summe += gb * menge
  }
  return summe
}

/** Was das Neue besser kann, in kurzen Sätzen. Verglichen wird das ganze Setup davor und danach. */
export function nutzenVon(vorher: Bestandteil[], nachher: Bestandteil[], alt: Produkt | null, neu: Produkt, platz: Platz, b: Bedarf, fps: FpsTabellen): string[] {
  const haupt = neu.kategorie
  const saetze: (string | false)[] = []
  if (haupt === 'grafikkarte' || haupt === 'cpu') saetze.push(...fpsSaetze(vorher, nachher, b, fps))
  if (haupt === 'grafikkarte') saetze.push(...karte(alt, neu, b))
  if (haupt === 'cpu') saetze.push(mehr(daten(alt, 'cpu')?.kerne, daten(neu, 'cpu')?.kerne, 'Kerne'))
  if (haupt === 'cpu' || haupt === 'ram') saetze.push(mehr(gesamtGb(vorher, 'ram'), gesamtGb(nachher, 'ram'), 'GB Arbeitsspeicher'))
  if (haupt === 'ssd') saetze.push(`${speicherGroesse(gesamtGb(nachher, 'ssd') ?? 0)} statt ${speicherGroesse(gesamtGb(vorher, 'ssd') ?? 0)} Speicherplatz.`)
  saetze.push(...einzeln(alt, neu, platz))
  return saetze.filter((s) => s !== false)
}

const daten = <K extends Kategorie>(p: Produkt | null, k: K) => (p?.kategorie === k ? (p.daten as DatenVon<K>) : undefined)
const mehr = (alt: number | null | undefined, neu: number | null | undefined, einheit: string): string | false =>
  typeof alt === 'number' && typeof neu === 'number' && neu > alt && `${zahl(neu)} statt ${zahl(alt)} ${einheit}.`

const schaetze = (teile: Bestandteil[], spiel: Spiel, { aufloesung, grafik }: Gaming, t: FpsTabellen) =>
  schaetzeFps({ spiel, aufloesung, grafik, karte: erstes(teile, 'grafikkarte')?.daten.chip ?? null, prozessor: erstes(teile, 'cpu')?.daten.chip ?? null }, t)

/** Wie viele FPS schafft das Setup höchstens, im schnellsten der Spiele? `null`, wenn eines ohne Messwerte schneller sein könnte. */
export function hoechsteFps(teile: Bestandteil[], g: Gaming, t: FpsTabellen): number | null {
  const alle = g.spiele.map((s) => schaetze(teile, s, g, t))
  const hoechste = Math.max(0, ...alle.map((s) => (s.art === 'keine' ? 0 : s.bis)))
  return hoechste < g.zielFps && alle.some((s) => s.art === 'keine') ? null : hoechste
}

function fpsSaetze(vorher: Bestandteil[], nachher: Bestandteil[], { gaming }: Bedarf, t: FpsTabellen): string[] {
  if (!gaming) return []
  const index = (teile: Bestandteil[]) => t.karten.find((k) => k.chip === erstes(teile, 'grafikkarte')?.daten.chip)?.[gaming.aufloesung]
  const [indexVorher, indexNachher] = [index(vorher), index(nachher)]
  return gaming.spiele.flatMap((spiel) => {
    const name = t.spiele.find((s) => s.id === spiel)?.name ?? spiel
    const [alt, neu] = [schaetze(vorher, spiel, gaming, t), schaetze(nachher, spiel, gaming, t)]
    if (neu.art === 'keine') {
      const schneller = indexVorher && indexNachher ? Math.round((indexNachher / indexVorher - 1) * 100) : 0
      return schneller > 0 ? [`${name}: Dazu fehlen uns Messwerte. Im Schnitt vieler Spiele ist die neue Karte rund ${schneller} Prozent schneller.`] : []
    }
    if (alt.art === 'keine') return [`${name}: geschätzt ${neu.von} bis ${neu.bis} FPS.`]
    return neu.richtwert > alt.richtwert ? [`${name}: geschätzt ${neu.von} bis ${neu.bis} FPS statt ${alt.von} bis ${alt.bis}.`] : []
  })
}

function karte(alt: Produkt | null, neu: Produkt, b: Bedarf): (string | false)[] {
  if (!alt) {
    return [b.grafikkarteNoetig
      ? 'Für das, was du vorhast, brauchst du eine eigene Grafikkarte. Im Moment ist keine eingetragen.'
      : 'Dein Prozessor hat keine eigene Grafikeinheit. Ohne Grafikkarte bleibt der Bildschirm schwarz.']
  }
  return [
    b.nurNvidia && !istNvidia(alt) && istNvidia(neu) && 'Viele KI-Programme rechnen nur mit Karten von NVIDIA.',
    b.zielVramGb > b.minVramGb && mehr(daten(alt, 'grafikkarte')?.vramGb, daten(neu, 'grafikkarte')?.vramGb, 'GB Grafikspeicher'),
  ]
}

/** Karten ohne Messwerte haben keinen Chip-Schlüssel, dann zählt der Name. */
export const istNvidia = (p: Produkt) => /\b(rtx|gtx|geforce|quadro|nvidia)\b/i.test(`${p.hersteller} ${p.modell} ${'chip' in p.daten ? (p.daten.chip ?? '') : ''}`)

/** Der neue Monitor kann weniger Bildpunkte haben, wenn in einer kleineren Auflösung gespielt wird. Das sagen wir dazu. */
export function wenigerScharf(alt: Produkt | null, neu: Produkt): string | false {
  const [a, n] = [daten(alt, 'monitor')?.aufloesung, daten(neu, 'monitor')?.aufloesung]
  return !!a && !!n && AUFLOESUNGEN.indexOf(n) < AUFLOESUNGEN.indexOf(a) &&
    `Der neue Monitor hat nur ${AUFLOESUNG_NAMEN[n]} statt ${AUFLOESUNG_NAMEN[a]}, weil du in ${AUFLOESUNG_NAMEN[n]} spielen willst.`
}

function einzeln(alt: Produkt | null, neu: Produkt, platz: Platz): (string | false)[] {
  switch (neu.kategorie) {
    case 'monitor': {
      const [a, n] = [daten(alt, 'monitor'), neu.daten]
      if (!a) return ['Mehr Platz für Fenster nebeneinander.']
      return [
        // Über dem, was für den Zweck reicht, merkt man mehr Hertz kaum.
        (a.hz ?? 0) < (platz.monitor?.zielHz ?? 0) && mehr(a.hz, n.hz, 'Hz'),
        a.aufloesung !== null && n.aufloesung !== null && AUFLOESUNGEN.indexOf(n.aufloesung) > AUFLOESUNGEN.indexOf(a.aufloesung) && `${AUFLOESUNG_NAMEN[n.aufloesung]} statt ${AUFLOESUNG_NAMEN[a.aufloesung]}.`,
        n.hoehenverstellbar === true && !a.hoehenverstellbar && 'In der Höhe verstellbar.',
      ]
    }
    case 'laptop': {
      const [a, n] = [daten(alt, 'laptop'), neu.daten]
      return [
        mehr(a?.ramGb, n.ramGb, 'GB Arbeitsspeicher'),
        mehr(a?.kerne, n.kerne, 'Kerne'),
        !!a?.ssdGb && !!n.ssdGb && n.ssdGb > a.ssdGb && `${speicherGroesse(n.ssdGb)} statt ${speicherGroesse(a.ssdGb)} Speicherplatz.`,
        (a?.vramGb ?? 0) === 0 ? !!n.vramGb && `Hat eine eigene Grafikkarte mit ${n.vramGb} GB Speicher.` : mehr(a?.vramGb, n.vramGb, 'GB Grafikspeicher'),
        !!a?.gewichtG && !!n.gewichtG && n.gewichtG < a.gewichtG && `${zahl(n.gewichtG / 1000)} statt ${zahl(a.gewichtG / 1000)} kg schwer.`,
        mehr(a?.akkuWh, n.akkuWh, 'Wh Akku'),
      ]
    }
    case 'tisch': {
      const a = daten(alt, 'tisch')
      return [mehr(a?.breiteCm, neu.daten.breiteCm, 'cm breit'), neu.daten.stehhoehe === true && !a?.stehhoehe && 'Lässt sich zum Arbeiten im Stehen hochfahren.']
    }
    case 'stuhl': {
      const a = daten(alt, 'stuhl')
      return [neu.daten.lordose === true && !a?.lordose && 'Stützt den unteren Rücken.', neu.daten.armlehnen === 'verstellbar' && a?.armlehnen !== 'verstellbar' && 'Die Armlehnen lassen sich verstellen.']
    }
    case 'webcam': {
      const a = daten(alt, 'webcam')
      return [!!a?.aufloesung && !!neu.daten.aufloesung && a.aufloesung !== neu.daten.aufloesung && `${WEBCAM_NAMEN[neu.daten.aufloesung]} statt ${WEBCAM_NAMEN[a.aufloesung]}.`]
    }
    case 'nas': return [mehr(daten(alt, 'nas')?.ramGb, neu.daten.ramGb, 'GB Arbeitsspeicher, damit mehrere Dienste gleichzeitig laufen')]
    case 'festplatte': {
      const a = daten(alt, 'festplatte')
      if (!a) return ['Fällt eine Festplatte aus, ist auf der anderen noch alles da.']
      return [!!a.gb && !!neu.daten.gb && neu.daten.gb > a.gb && `${speicherGroesse(neu.daten.gb)} statt ${speicherGroesse(a.gb)} Speicherplatz.`]
    }
    default: return []
  }
}
