import { createContext, useContext, type CSSProperties, type ReactNode } from 'react'
import type { Betrieb } from '../logik/betrieb'
import { PC_TEILE, type Kategorie, type Produkt, type ProduktVon } from '../logik/modell'
import { Schirm } from './Schirm'
import { gezeigt as zeiger, leererPlatz, mitMaus } from './zeiger'

/**
 * Aufbauzeichnung in Millimetern. Monitore, Laptop, Tischbreite, Grafikkarte, Netzteil und Mainboard haben ihre
 * echten Maße, der Rest ist schematisch. Jede Nummer steht auch in der Teileliste. Was zu den meisten Setups gehört
 * und noch fehlt, ist blass vorgezeichnet und trägt ein Plus.
 *
 * Für Tastatur und Vorleseprogramme gibt es dieselben Wege in der Liste, deshalb ist das hier nur ein Bild.
 */
export type Position = { id: string; nr: number; menge: number; produkt: Produkt }
/** Angetippt: ein Teil (mit `id`) oder ein leerer Platz */
export type BeiWahl = (kategorie: Kategorie, id?: string) => void

type Punkt = [number, number]

/** Was alle Teile der Zeichnung wissen müssen */
type Lage = {
  onWahl: BeiWahl | undefined
  lauf: Betrieb
  /** Id des Teils, auf das gerade jemand zeigt */
  gezeigt: string | null
  /** Teile, die in der Vorschau anders sind als im Setup */
  anders: ReadonlySet<string>
}
const LageKontext = createContext<Lage | null>(null)
const useLage = () => useContext(LageKontext)!

const suche = <K extends Kategorie>(p: Position[], k: K) =>
  p.find((x) => x.produkt.kategorie === k) as { id: string; nr: number; menge: number; produkt: ProduktVon<K> } | undefined

/** Klick und Zeigen sind für ein Teil und seine Nummer dasselbe. */
function useGriff(p: Position | undefined, k: Kategorie) {
  const { onWahl, lauf, gezeigt, anders } = useLage()
  const id = p?.id ?? leererPlatz(k)
  return {
    klassen: [gezeigt === id && 'gezeigt', p && anders.has(p.id) && 'anders', p && lauf.stoert[k] && `stoert ${lauf.stoert[k]}`].filter(Boolean).join(' '),
    stoert: p && lauf.stoert[k],
    griff: {
      'data-teil': k,
      ...(onWahl && { onClick: () => onWahl(k, p?.id) }),
      ...((p || onWahl) && { onPointerMove: mitMaus(() => zeiger.setze(id)), onPointerLeave: mitMaus(() => zeiger.setze(null)) }),
    },
  }
}

/** Zeichnet sich neu, sobald ein anderes Produkt an dieser Stelle steht. */
function Teil({ p, k, children }: { p: Position | undefined; k: Kategorie; children: ReactNode }) {
  const { klassen, griff } = useGriff(p, k)
  return <g key={p?.produkt.id ?? 'leer'} className={`${p ? 'strich' : 'leer'} ${klassen}`} style={{ '--nr': p?.nr ?? 0 } as CSSProperties} {...griff}>{children}</g>
}

function Nummer({ p, k, bei: [x, y], r = 30 }: { p: Position | undefined; k: Kategorie; bei: Punkt; r?: number }) {
  const { onWahl } = useLage()
  const { klassen, stoert, griff } = useGriff(p, k)
  if (!p && !onWahl) return null
  return (
    <g className={`${p ? 'nummer' : 'nummer plus'} ${klassen}`} {...griff}>
      <circle cx={x} cy={y} r={r} />
      {p
        ? <text x={x} y={y} fontSize={r * 1.15} textAnchor="middle" dominantBaseline="central">{p.nr}</text>
        : <path d={`M${x - r * 0.45} ${y}h${r * 0.9}M${x} ${y - r * 0.45}v${r * 0.9}`} />}
      {stoert && (
        <g className="ausruf">
          <circle cx={x + r * 0.85} cy={y - r * 0.85} r={r * 0.6} />
          <text x={x + r * 0.85} y={y - r * 0.85} fontSize={r} textAnchor="middle" dominantBaseline="central">!</text>
        </g>
      )}
    </g>
  )
}

/** Stuhl, Tasche, Kabel und Kleinkram stehen nur in der Liste. */
const GEZEICHNET: Kategorie[] = [...PC_TEILE, 'tastatur', 'maus', 'headset', 'betriebssystem', 'laptop', 'webcam', 'mikrofon', 'lautsprecher', 'tisch', 'licht', 'netzwerk', 'nas']
/** Diese Plätze sind auch leer zu sehen. */
const VORGEZEICHNET: Kategorie[] = [...PC_TEILE, 'monitor', 'tastatur', 'maus', 'headset', 'betriebssystem']

const NICHTS: ReadonlySet<string> = new Set()

/** Ohne `onWahl` nur zum Ansehen, dann fehlen auch die Plus auf leeren Plätzen. Mit `nurPc` bleibt der Schreibtisch weg. */
export function Zeichnung({ positionen, onWahl, lauf, gezeigt = null, anders = NICHTS, nurPc = false }: { positionen: Position[]; onWahl?: BeiWahl; lauf: Betrieb; gezeigt?: string | null; anders?: ReadonlySet<string>; nurPc?: boolean }) {
  const namen = positionen
    .filter((p) => p.produkt.kategorie === 'monitor' || (GEZEICHNET.includes(p.produkt.kategorie) && suche(positionen, p.produkt.kategorie) === p))
    .toSorted((a, b) => a.nr - b.nr).map((p) => `${p.nr} ${p.produkt.modell}`).join(', ')
  // Wer nur einen Laptop oder ein NAS hat, braucht kein leeres Gehäuse daneben.
  const ohnePc = (suche(positionen, 'laptop') ?? suche(positionen, 'nas')) !== undefined && !PC_TEILE.some((k) => suche(positionen, k))
  // Kleinkram ohne eigene Zeichnung soll nicht alles andere blass machen.
  const kategorie = positionen.find((p) => p.id === gezeigt)?.produkt.kategorie ?? VORGEZEICHNET.find((k) => leererPlatz(k) === gezeigt)
  const imBild = kategorie !== undefined && (kategorie === 'monitor' || GEZEICHNET.includes(kategorie))
  return (
    <LageKontext value={{ onWahl, lauf, gezeigt, anders }}>
      <div className={['zeichnung', !onWahl && 'fest', imBild && 'zeigt'].filter(Boolean).join(' ')} role="img" aria-label={namen ? `Aufbauzeichnung mit Positionsnummern: ${namen}` : 'Leere Aufbauzeichnung mit Schreibtisch und PC'}>
        {!nurPc && <Tisch positionen={positionen} ohnePc={ohnePc} />}
        {!ohnePc && <Gehaeuse positionen={positionen} />}
      </div>
    </LageKontext>
  )
}

/* ---------- Schreibtisch, von vorne ---------- */

const ZOLL_MM = 25.4
const FUSS = 120
const TIEFE = 190

/** Laptops haben Bildschirme im Verhältnis 16:10, Monitore 16:9. Daraus folgen Breite und Höhe. */
const masse = (zoll: number, [b, h]: Punkt): Punkt => [(zoll * ZOLL_MM * b) / Math.hypot(b, h), (zoll * ZOLL_MM * h) / Math.hypot(b, h)]

/** Wie das Licht vom Bildschirm ausläuft. Viele blasse Flächen übereinander, denn ein Weichzeichner wäre auf schwachen Geräten langsam. */
const SCHEIN = Array.from({ length: 20 }, (_, i) => ({ rand: 3 * (i + 1) + 0.15 * (i + 1) ** 2, staerke: 0.055 * (1 - i / 20) }))

function Schein({ x, y, breite, hoehe }: { x: number; y: number; breite: number; hoehe: number }) {
  return <g className="schein">{SCHEIN.map(({ rand: r, staerke }) => <rect key={r} x={x - r} y={y - r} width={breite + 2 * r} height={hoehe + 2 * r} rx={8 + r} fillOpacity={staerke} />)}</g>
}

function Tisch({ positionen, ohnePc }: { positionen: Position[]; ohnePc: boolean }) {
  const { lauf } = useLage()
  const da = positionen.filter((p) => p.produkt.kategorie === 'monitor')
  const monitore: (Position | undefined)[] = da.length ? da : [undefined]
  const [tastatur, maus, headset, system] = [suche(positionen, 'tastatur'), suche(positionen, 'maus'), suche(positionen, 'headset'), suche(positionen, 'betriebssystem')]
  const [laptop, tisch, webcam, mikrofon, boxen] = [suche(positionen, 'laptop'), suche(positionen, 'tisch'), suche(positionen, 'webcam'), suche(positionen, 'mikrofon'), suche(positionen, 'lautsprecher')]
  const [licht, netzwerk, nas] = [suche(positionen, 'licht'), suche(positionen, 'netzwerk'), suche(positionen, 'nas')]

  // Von links nach rechts: Headset, Laptop, Box, Monitore, Box und alles Übrige.
  let x = 220
  let hoechster = 260
  /** Oberkante des Bildschirms, auf dem Webcam und Monitorleuchte sitzen: Mitte, Höhe, linker Rand */
  let kante: { mitte: number; y: number; links: number } | null = null
  const teile: ReactNode[] = []

  if (laptop) {
    const [breite, hoehe] = masse(laptop.produkt.daten.zoll ?? 15.6, [16, 10])
    hoechster = Math.max(hoechster, hoehe)
    const bild = lauf.pc === null ? lauf.bild : { art: 'muster' as const, zweck: null }
    teile.push(
      <g key="laptop">
        {bild && <Schein x={x} y={40 - hoehe} breite={breite} hoehe={hoehe} />}
        <Teil p={laptop} k="laptop">
          <rect pathLength={1} x={x} y={40 - hoehe} width={breite} height={hoehe} rx={8} className="flaeche" />
          <path pathLength={1} d={`M${x} 40h${breite}l26 88h${-breite - 52}z`} className="flaeche" />
          <path pathLength={1} d={`M${x + 12} 62h${breite - 24}M${x + 6} 84h${breite - 12}`} className="duenn" />
          <Schirm x={x + 12} y={52 - hoehe} breite={breite - 24} hoehe={hoehe - 24} bild={bild} />
        </Teil>
        <Nummer p={laptop} k="laptop" bei={[x + breite / 2, 84]} r={34} />
      </g>,
    )
    if (da.length === 0) kante = { mitte: x + breite / 2, y: 40 - hoehe, links: x }
    x += breite + 130
  }

  const box = (links: number) => (
    <Teil p={boxen} k="lautsprecher">
      <rect pathLength={1} x={links} y={-150} width={90} height={180} rx={8} className="flaeche" />
      <circle pathLength={1} cx={links + 45} cy={-32} r={30} />
      <circle pathLength={1} cx={links + 45} cy={-108} r={14} className="duenn" />
    </Teil>
  )
  if (boxen) {
    teile.push(<g key="box-links">{box(x)}</g>)
    x += 126
  }

  const ersterMonitor = x
  for (const p of monitore) {
    const [breite, hoehe] = masse((p?.produkt as ProduktVon<'monitor'> | undefined)?.daten.zoll ?? 24, [16, 9])
    hoechster = Math.max(hoechster, hoehe + FUSS)
    kante ??= { mitte: x + breite / 2, y: -FUSS - hoehe, links: x }
    for (let i = 0; i < (p?.menge ?? 1); i++) {
      const links = x
      teile.push(
        <g key={`${p?.id}-${i}`}>
          {p && lauf.monitor && lauf.bild && <Schein x={links} y={-FUSS - hoehe} breite={breite} hoehe={hoehe} />}
          <Teil p={p} k="monitor">
            <rect pathLength={1} x={links} y={-FUSS - hoehe} width={breite} height={hoehe} rx={8} className="flaeche" />
            <path pathLength={1} d={`M${links + breite / 2 - 26} ${-FUSS}v${FUSS + 24}h52v${-FUSS - 24}M${links + breite / 2 - 120} 24h240`} />
            {p && <Schirm x={links + 14} y={-FUSS - hoehe + 14} breite={breite - 28} hoehe={hoehe - 28} bild={lauf.monitor ? lauf.bild : null} nebenbei={links !== ersterMonitor || (laptop !== undefined && lauf.pc === null)} />}
          </Teil>
          {i === 0 && <Nummer p={p} k="monitor" bei={[links + breite / 2, p ? -46 : -FUSS - hoehe / 2]} r={38} />}
        </g>,
      )
      x += breite + 36
    }
  }
  const mitte = (ersterMonitor + x - 36) / 2
  const tasten = mitte - 250

  if (boxen) {
    teile.push(<g key="box-rechts">{box(x)}<Nummer p={boxen} k="lautsprecher" bei={[x + 45, -190]} r={34} /></g>)
    x += 126
  }
  if (mikrofon) {
    teile.push(
      <g key="mikrofon">
        <Teil p={mikrofon} k="mikrofon">
          <path pathLength={1} d={`M${x + 50} 24v-90M${x + 10} 24h80M${x + 16} -112v18q0 32 34 32t34 -32v-18`} />
          <rect pathLength={1} x={x + 26} y={-176} width={48} height={96} rx={24} className="flaeche" />
        </Teil>
        <Nummer p={mikrofon} k="mikrofon" bei={[x + 50, -222]} r={34} />
      </g>,
    )
    x += 136
  }
  const leuchteOben = licht?.produkt.daten.art === 'monitorleuchte'
  if (licht && !leuchteOben) {
    const ring = licht.produkt.daten.art === 'videoleuchte'
    hoechster = Math.max(hoechster, 440)
    teile.push(
      <g key="licht">
        <Teil p={licht} k="licht">
          {ring
            ? <><path pathLength={1} d={`M${x + 90} 24v-240M${x + 40} 24h100`} /><circle pathLength={1} cx={x + 90} cy={-306} r={86} className="flaeche" /><circle pathLength={1} cx={x + 90} cy={-306} r={56} className="duenn" /></>
            : <><path pathLength={1} d={`M${x + 140} 24l-60 -200l80 -150M${x + 90} 24h100`} /><path pathLength={1} d={`M${x + 172} -350l-106 34l-26 74l166 -54z`} className="flaeche" /></>}
        </Teil>
        <Nummer p={licht} k="licht" bei={ring ? [x + 90, -306] : [x + 80, -400]} r={34} />
      </g>,
    )
    x += 226
  }
  if (nas) {
    const schaechte = Math.min(6, nas.produkt.daten.schaechte ?? 2)
    const breite = 30 + schaechte * 40
    teile.push(
      <g key="nas">
        <Teil p={nas} k="nas">
          <rect pathLength={1} x={x} y={-150} width={breite} height={180} rx={6} className="flaeche" />
          {Array.from({ length: schaechte }, (_, i) => <rect key={i} pathLength={1} x={x + 19 + i * 40} y={-134} width={32} height={118} rx={3} className="duenn" />)}
        </Teil>
        <Nummer p={nas} k="nas" bei={[x + breite / 2, -194]} r={34} />
      </g>,
    )
    x += breite + 36
  }
  if (netzwerk) {
    teile.push(
      <g key="netzwerk">
        <Teil p={netzwerk} k="netzwerk">
          <path pathLength={1} d={`M${x + 24} -20v-120M${x + 176} -20v-120`} />
          <rect pathLength={1} x={x} y={-20} width={200} height={46} rx={8} className="flaeche" />
          <path pathLength={1} d={`M${x + 20} 4h90`} className="duenn" />
        </Teil>
        <Nummer p={netzwerk} k="netzwerk" bei={[x + 100, -66]} r={34} />
      </g>,
    )
    x += 236
  }

  // Webcam und Monitorleuchte sitzen auf dem ersten Bildschirm.
  if (kante && (webcam || leuchteOben)) {
    const { mitte: m, y, links } = kante
    const kamera = leuchteOben ? links + 70 : m
    hoechster = Math.max(hoechster, -y + 100)
    teile.push(
      <g key="oben-drauf">
        {leuchteOben && <Teil p={licht} k="licht"><rect pathLength={1} x={m - 120} y={y - 24} width={240} height={20} rx={10} className="flaeche" /></Teil>}
        {leuchteOben && <Nummer p={licht} k="licht" bei={[m, y - 66]} r={34} />}
        {webcam && <Teil p={webcam} k="webcam"><rect pathLength={1} x={kamera - 44} y={y - 32} width={88} height={28} rx={14} className="flaeche" /><circle pathLength={1} cx={kamera} cy={y - 18} r={7} /></Teil>}
        {webcam && <Nummer p={webcam} k="webcam" bei={[kamera, y - 74]} r={34} />}
      </g>,
    )
  }
  const breite = Math.max(x - 36, 640, tasten + 516, (tisch?.produkt.daten.breiteCm ?? 0) * 10)

  return (
    <svg viewBox={`-60 ${-hoechster - 30} ${breite + 120} ${hoechster + TIEFE + 110}`} style={{ flexGrow: breite + 120 }} preserveAspectRatio="xMidYMax" aria-hidden="true">
      <path className="platte" d={`M0 0H${breite}L${breite + 40} ${TIEFE}H-40Z`} />
      <path d={`M-40 ${TIEFE}v26H${breite + 40}v-26M0 ${TIEFE + 26}v36M${breite} ${TIEFE + 26}v36`} className="ruhig" />
      {tisch && <Nummer p={tisch} k="tisch" bei={[breite - 60, TIEFE + 6]} r={34} />}
      {teile}
      <Teil p={headset} k="headset">
        <path pathLength={1} d="M24 -40C24 -230 176 -230 176 -40" />
        <rect pathLength={1} x={4} y={-70} width={44} height={96} rx={20} className="flaeche" />
        <rect pathLength={1} x={152} y={-70} width={44} height={96} rx={20} className="flaeche" />
        <path pathLength={1} d="M30 26q10 34 56 34" />
      </Teil>
      <Nummer p={headset} k="headset" bei={[100, -108]} r={38} />
      <Teil p={tastatur} k="tastatur">
        <path pathLength={1} d={`M${tasten + 10} 70h400l10 76h-420z`} className="flaeche" />
        <path pathLength={1} d={`M${tasten + 14} 95h394M${tasten + 10} 120h402`} className="duenn" />
      </Teil>
      <Nummer p={tastatur} k="tastatur" bei={[tasten + 210, 108]} r={34} />
      <Teil p={maus} k="maus">
        <path pathLength={1} d={`M${tasten + 475} 146q-14 -76 34 -76q48 0 34 76q-34 14 -68 0z`} className="flaeche" />
      </Teil>
      <Nummer p={maus} k="maus" bei={[tasten + 509, 32]} r={34} />
      {(system || !ohnePc) && (
        <>
          <Teil p={system} k="betriebssystem">
            <path pathLength={1} d={`M${tasten - 74} 96h52v28h-52zM${tasten - 22} 102h18v16h-18`} className="flaeche" />
          </Teil>
          <Nummer p={system} k="betriebssystem" bei={[tasten - 116, 110]} r={34} />
        </>
      )}
    </svg>
  )
}

/* ---------- PC, Blick durch die offene Seite ---------- */

/** Im Gehäuse steckt mehr Kleines als am Tisch, deshalb bekommt es mehr Platz, als ihm nach Maßstab zustünde. */
const GROESSER = 1.5

function Gehaeuse({ positionen }: { positionen: Position[] }) {
  const { lauf, gezeigt } = useLage()
  const an = lauf.pc === true
  const t = {
    gehaeuse: suche(positionen, 'gehaeuse'), board: suche(positionen, 'mainboard'), cpu: suche(positionen, 'cpu'),
    kuehler: suche(positionen, 'kuehler'), ram: suche(positionen, 'ram'), karte: suche(positionen, 'grafikkarte'),
    ssd: suche(positionen, 'ssd'), netzteil: suche(positionen, 'netzteil'),
  }
  const platz = t.gehaeuse?.produkt.daten.grafikkarteMaxMm ?? null
  const grossesBoard = t.board?.produkt.daten.format === 'ATX' || t.board?.produkt.daten.format === 'E-ATX'
  const grossesGehaeuse = t.gehaeuse?.produkt.daten.mainboardFormat !== 'µATX'
  const laenge = t.karte?.produkt.daten.laengeMm ?? 240
  const breite = Math.max(platz ?? 340, laenge) + 50
  const hoehe = grossesGehaeuse ? 470 : 440
  const netzteil = t.netzteil?.produkt.daten.laengeMm ?? 150
  const [bx, by, bh] = [22, 26, grossesBoard ? 305 : 244]
  const riegel = Math.min(4, (t.ram?.produkt.daten.module ?? 2) * (t.ram?.menge ?? 1))

  // Wohin die Hinweislinien zeigen, von oben nach unten sortiert, damit sie sich nicht kreuzen.
  const anker: [Kategorie, Position | undefined, Punkt][] = [
    ['ram', t.ram, [bx + 178, by + 24]],
    ['kuehler', t.kuehler, [bx + 146, by + 58]],
    ['mainboard', t.board, [bx + 236, by + 92]],
    ['cpu', t.cpu, [bx + 104, by + 86]],
    ['ssd', t.ssd, [bx + 150, by + 163]],
    ['grafikkarte', t.karte, [bx + laenge - 12, by + 200]],
    ['gehaeuse', t.gehaeuse, [breite, hoehe - 130]],
    ['netzteil', t.netzteil, [bx + netzteil - 10, hoehe - 60]],
  ]
  const abstand = Math.min(72, (hoehe - 30) / (anker.length - 1))
  const spalte = breite + 80

  return (
    <svg viewBox={`-14 -34 ${breite + 142} ${hoehe + 82}`} style={{ flexGrow: (breite + 142) * GROESSER }} preserveAspectRatio="xMidYMax" aria-hidden="true">
      <Teil p={t.gehaeuse} k="gehaeuse">
        <rect pathLength={1} width={breite} height={hoehe} rx={10} className="flaeche" />
        <path pathLength={1} d={`M20 ${hoehe}v16h46v-16M${breite - 66} ${hoehe}v16h46v-16`} />
        <path pathLength={1} d={`M10 ${hoehe - 112}H${breite - 10}`} className="duenn" />
        <circle key={String(an)} pathLength={1} cx={breite - 22} cy={22} r={7} className={an ? 'lampe an' : 'lampe'} />
      </Teil>
      <Teil p={t.board} k="mainboard"><rect pathLength={1} x={bx} y={by} width={244} height={bh} rx={4} className="platine" /></Teil>
      <Teil p={t.cpu} k="cpu"><rect pathLength={1} x={bx + 84} y={by + 66} width={40} height={40} rx={3} className="flaeche" /></Teil>
      {t.cpu && !t.kuehler
        ? <circle cx={bx + 104} cy={by + 86} r={44} className="gestrichelt" />
        : <Teil p={t.kuehler} k="kuehler"><path pathLength={1} d={`M${bx + 52} ${by + 26}h104v120h-104zM${bx + 68} ${by + 26}v120M${bx + 140} ${by + 26}v120`} /></Teil>}
      <Teil p={t.ram} k="ram">
        <rect x={bx + 166} y={by + 6} width={16 + riegel * 15} height={149} className="griff" />
        {Array.from({ length: riegel }, (_, i) => <rect key={i} pathLength={1} x={bx + 174 + i * 15} y={by + 14} width={8} height={133} rx={2} className="flaeche" />)}
      </Teil>
      <Teil p={t.ssd} k="ssd"><rect pathLength={1} x={bx + 76} y={by + 153} width={80} height={20} rx={3} className="flaeche" /></Teil>
      <Teil p={t.karte} k="grafikkarte">
        <rect pathLength={1} x={bx} y={by + 182} width={laenge} height={42} rx={4} className="flaeche kraeftig" />
        <path pathLength={1} d={`M${bx} ${by + 176}v60`} />
      </Teil>
      {platz && t.karte?.produkt.daten.laengeMm && (
        <g className="mass">
          <path d={`M${bx} ${by + 254}H${bx + platz}M${bx} ${by + 244}v20M${bx + platz} ${by + 244}v20M${bx + laenge} ${by + 230}v34`} />
          <text x={bx + 6} y={by + 284} fontSize={21}>{laenge} von {platz} mm Platz</text>
        </g>
      )}
      <Teil p={t.netzteil} k="netzteil">
        <rect pathLength={1} x={bx - 10} y={hoehe - 98} width={netzteil} height={86} rx={4} className="flaeche" />
        <circle pathLength={1} cx={bx - 10 + netzteil / 2} cy={hoehe - 55} r={32} className="duenn" />
        <g key={String(an)} className={an ? 'luefter an' : 'luefter'}><path pathLength={1} d={`M${bx - 10 + netzteil / 2 - 28} ${hoehe - 55}h56M${bx - 10 + netzteil / 2} ${hoehe - 83}v56`} className="duenn" /></g>
      </Teil>
      {anker.map(([k, p, [x, y]], i) => {
        const ziel: Punkt = [spalte, 4 + i * abstand]
        return (
          <g key={k} className={['leitung', !p && 'offen', (p?.id ?? leererPlatz(k)) === gezeigt && 'gezeigt', p && lauf.stoert[k] && `stoert ${lauf.stoert[k]}`].filter(Boolean).join(' ')}>
            <path className="hinweis" d={`M${x} ${y}L${ziel[0] - 26} ${ziel[1]}`} />
            <circle className="anker" cx={x} cy={y} r={5} />
            <Nummer p={p} k={k} bei={ziel} r={26} />
          </g>
        )
      })}
    </svg>
  )
}
