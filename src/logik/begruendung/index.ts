import type { Bedarf, Platz } from '../bedarf'
import { schaetzeFps, type FpsTabellen, type Schaetzung } from '../fps'
import { schaetzeLast, type Teil } from '../kompatibilitaet'
import { AUFLOESUNG_NAMEN, speicherGroesse, zahl, type DatenVon, type Kategorie, type Produkt } from '../modell'
import * as platz from './arbeitsplatz'

export type Zusammenhang = { platz: Platz; bedarf: Bedarf; teile: Teil[]; fps: FpsTabellen }

/** Ein Satz, warum dieses Teil im Setup ist. Verwendet nur Werte, die in den Daten stehen. */
export function begruende(p: Produkt, z: Zusammenhang): string {
  switch (p.kategorie) {
    case 'cpu': return prozessor(p.daten, z)
    case 'kuehler': return kuehler(p.daten, z)
    case 'mainboard': return mainboard(p.daten, z)
    case 'ram': return arbeitsspeicher(p.daten, z)
    case 'grafikkarte': return grafikkarte(p.daten, z)
    case 'ssd': return ssd(p.daten, z)
    case 'netzteil': return netzteil(p.daten, z)
    case 'gehaeuse': return gehaeuse(p.daten, z)
    case 'monitor': return monitor(p.daten, z)
    case 'tastatur': return `Layout ${p.daten.layout ?? 'nicht angegeben'}, ${p.daten.verbindung === 'kabel' ? 'per Kabel angeschlossen und damit ohne Akku' : 'kabellos'}.`
    case 'maus': return `${p.daten.verbindung === 'kabel' ? 'Per Kabel angeschlossen und damit ohne Akku' : 'Kabellos, es liegt also nichts im Weg'}${p.daten.dpi ? `, Abtastung bis ${zahl(p.daten.dpi)} dpi` : ''}.`
    case 'headset': return `Kopfhörer${p.daten.mikrofon ? ' und Mikrofon' : ''} in einem${p.daten.anschluss === 'usb' ? ', Anschluss per USB' : ''}.`
    case 'betriebssystem': return `Ein selbst gebauter PC kommt ohne Betriebssystem.${p.daten.sprache ? ` Sprache: ${p.daten.sprache}.` : ''}`
    case 'laptop': return platz.laptop(p.daten, z.bedarf)
    case 'nas': return platz.nas(p.daten, z.bedarf)
    case 'festplatte': return platz.festplatte(p.daten, z.bedarf)
    case 'lautsprecher': return platz.lautsprecher(p.daten)
    case 'mikrofon': return platz.mikrofon(p.daten)
    case 'webcam': return platz.webcam(p.daten)
    case 'tisch': return platz.tisch(p.daten, z.bedarf)
    case 'stuhl': return platz.stuhl(p.daten, z.bedarf)
    case 'licht': return platz.licht(p.daten)
    case 'netzwerk': return platz.netzwerk(p.daten)
    case 'tasche': return platz.tasche(p.daten, datenVon(z.teile, 'laptop'))
    case 'kabel': return platz.kabel(p.daten)
    case 'zubehoer': return platz.zubehoer(p.daten)
  }
}

const datenVon = <K extends Kategorie>(teile: Teil[], k: K) =>
  teile.find((t) => t.produkt.kategorie === k)?.produkt.daten as DatenVon<K> | undefined

function prozessor(d: DatenVon<'cpu'>, { bedarf, fps, teile }: Zusammenhang): string {
  const kerne = `${d.kerne ?? '?'} Kerne`
  if (bedarf.gaming) {
    const index = fps.prozessoren.find((p) => p.chip === d.chip)?.index
    return index
      ? `${kerne} und rund ${Math.round(index)} Prozent der Spieleleistung des schnellsten Prozessors in unseren Messdaten.`
      : `${kerne}, aber für Spiele liegen uns zu diesem Prozessor keine Messwerte vor.`
  }
  if ((d.kerne ?? 0) < bedarf.cpu.zielKerne) {
    return `${kerne} genügen für den Anfang, für dein Vorhaben wären ${bedarf.cpu.zielKerne} besser.`
  }
  if (bedarf.cpu.rechenlast) return `${kerne}, damit du beim Rechnen von Videos und Übersetzen von Programmen weniger wartest.`
  const ohneKarte = d.grafik && !datenVon(teile, 'grafikkarte')
  return `${kerne} reichen für deine Programme${ohneKarte ? ', und die eingebaute Grafikeinheit erspart dir eine Grafikkarte' : ''}.`
}

function kuehler(d: DatenVon<'kuehler'>, { bedarf, teile }: Zusammenhang): string {
  const cpu = datenVon(teile, 'cpu')
  const leistung = d.maxTdpW ? ` und führt bis zu ${d.maxTdpW} W Wärme ab` : ''
  if (cpu?.kuehlerDabei && bedarf.wuensche.leise) return `Ersetzt den beigelegten Kühler, weil du es leise willst${leistung && `,${leistung}`}.`
  return `${cpu?.kuehlerDabei === false ? 'Dem Prozessor liegt kein Kühler bei, dieser' : 'Dieser Kühler'} passt auf den Sockel${cpu?.sockel ? ` ${cpu.sockel}` : ''}${leistung}.`
}

function mainboard(d: DatenVon<'mainboard'>, { bedarf }: Zusammenhang): string {
  const extras = [bedarf.wlan && d.wlan && 'das gewünschte WLAN', d.m2Plaetze && `${d.m2Plaetze} Plätze für M.2-SSDs`].filter(Boolean).join(' und ')
  return `Passt mit Sockel ${d.sockel ?? '?'} und ${d.ramTyp ?? '?'} zu Prozessor und Arbeitsspeicher${extras && `, hat außerdem ${extras}`}.`
}

function arbeitsspeicher(d: DatenVon<'ram'>, { bedarf, teile }: Zusammenhang): string {
  const frei = (datenVon(teile, 'mainboard')?.ramPlaetze ?? 0) - (d.module ?? 0)
  const nachruesten = frei > 0 ? `, und ${frei} Plätze am Mainboard bleiben zum Nachrüsten frei` : ''
  return (d.gbGesamt ?? 0) >= bedarf.ramGb.ziel
    ? `${d.gbGesamt} GB sind für dein Vorhaben genug${nachruesten}.`
    : `${d.gbGesamt ?? '?'} GB sind ein solider Einstieg${nachruesten || `, empfohlen wären für dich später ${bedarf.ramGb.ziel} GB`}.`
}

function grafikkarte(d: DatenVon<'grafikkarte'>, { bedarf: { gaming, minVramGb, zielVramGb }, fps, teile }: Zusammenhang): string {
  const speicher = `${d.vramGb ?? '?'} GB Grafikspeicher`
  if (!gaming) {
    if (minVramGb === 0) return `Gibt das Bild aus und hat ${speicher}.`
    return (d.vramGb ?? 0) >= zielVramGb ? `Hat ${speicher}, für deine Programme ist das genug.` : `Hat ${speicher}, damit läuft alles, für große Projekte wären ${zielVramGb} GB bequemer.`
  }
  const prozessor = datenVon(teile, 'cpu')?.chip ?? null
  const [knappstes] = gaming.spiele
    .map((spiel) => ({ spiel, s: schaetzeFps({ spiel, aufloesung: gaming.aufloesung, grafik: gaming.grafik, karte: d.chip, prozessor }, fps) }))
    .filter((x): x is { spiel: typeof x.spiel; s: Schaetzung } => x.s.art !== 'keine')
    .toSorted((x, y) => x.s.richtwert - y.s.richtwert)
  const aufloesung = AUFLOESUNG_NAMEN[gaming.aufloesung]
  if (!knappstes) return `Hat ${speicher}, für ${aufloesung} ist das genug, eine FPS-Schätzung ist hier nicht möglich.`
  const name = fps.spiele.find((s) => s.id === knappstes.spiel)?.name ?? knappstes.spiel
  return `Schafft in ${name} bei ${aufloesung} geschätzt ${knappstes.s.von} bis ${knappstes.s.bis} FPS.`
}

function ssd(d: DatenVon<'ssd'>, { bedarf }: Zusammenhang): string {
  const groesse = d.gb ? speicherGroesse(d.gb) : 'Größe unbekannt'
  if (!bedarf.gaming) {
    if (bedarf.ssdGb.ziel <= 500) return `${groesse}, genug für Windows, Programme und Dokumente.`
    return (d.gb ?? 0) >= bedarf.ssdGb.ziel ? `${groesse}, damit auch große Projekte Platz haben.` : `${groesse}, genug für den Anfang, erweitern geht später.`
  }
  return (d.gb ?? 0) >= bedarf.ssdGb.ziel
    ? `${groesse}, damit mehrere große Spiele gleichzeitig Platz haben.`
    : `${groesse}, genug für Windows und ein paar Spiele, erweitern geht später.`
}

function netzteil(d: DatenVon<'netzteil'>, { teile }: Zusammenhang): string {
  const last = schaetzeLast(teile).watt
  const empfehlung = datenVon(teile, 'grafikkarte')?.netzteilMinW
  const erfuellt = empfehlung && d.watt && d.watt >= empfehlung ? ` und erfüllt die Empfehlung des Grafikkarten-Herstellers (${empfehlung} W)` : ''
  return `Der PC braucht höchstens rund ${last} W, dieses Netzteil liefert ${d.watt ?? '?'} W${erfuellt}.`
}

function gehaeuse(d: DatenVon<'gehaeuse'>, { bedarf }: Zusammenhang): string {
  const platz = [
    d.mainboardFormat && `Mainboards bis ${d.mainboardFormat}`,
    d.grafikkarteMaxMm && `Grafikkarten bis ${d.grafikkarteMaxMm} mm`,
    d.kuehlerMaxMm && `Kühler bis ${d.kuehlerMaxMm} mm Höhe`,
    bedarf.server && !bedarf.server.aufNas && d.festplattenPlaetze && `${d.festplattenPlaetze} Festplatten`,
  ].filter(Boolean).join(', ')
  return `Hat Platz für ${platz}${bedarf.wuensche.klein && d.volumenL ? `, bei ${d.volumenL} Litern Volumen` : ''}.`
}

function monitor(d: DatenVon<'monitor'>, { platz, bedarf }: Zusammenhang): string {
  const bild = `${d.zoll ? zahl(d.zoll) : '?'} Zoll, ${d.aufloesung ? AUFLOESUNG_NAMEN[d.aufloesung] : 'Auflösung unbekannt'} und ${d.hz ?? '?'} Hz`
  const ziel = platz.monitor?.zielHz ?? 0
  if (bedarf.gaming && platz.monitor?.aufloesung) {
    return (d.hz ?? 0) >= ziel
      ? `${bild}, passend zu deinem Ziel von ${ziel} FPS.`
      : `${bild}, er zeigt also höchstens ${d.hz} Bilder pro Sekunde statt der gewünschten ${ziel}.`
  }
  return `${bild}${d.hoehenverstellbar ? ', in der Höhe verstellbar für eine gute Sitzhaltung' : ', nur neigbar und nicht in der Höhe verstellbar'}.`
}
