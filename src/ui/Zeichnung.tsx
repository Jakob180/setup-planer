import type { ReactNode } from 'react'
import type { Kategorie, Produkt, ProduktVon } from '../logik/modell'

/**
 * Aufbauzeichnung in Millimetern. Monitore, Grafikkarte, Netzteil und Mainboard haben ihre echten
 * Maße, der Rest ist schematisch. Jede Nummer steht auch in der Teileliste. Was noch fehlt, ist blass
 * vorgezeichnet und trägt ein Plus.
 *
 * Für Tastatur und Vorleseprogramme gibt es dieselben Wege in der Liste, deshalb ist das hier nur ein Bild.
 */
export type Position = { id: string; nr: number; menge: number; produkt: Produkt }
/** Angetippt: ein Teil (mit `id`) oder ein leerer Platz */
export type BeiWahl = (kategorie: Kategorie, id?: string) => void

type Punkt = [number, number]

const suche = <K extends Kategorie>(p: Position[], k: K) =>
  p.find((x) => x.produkt.kategorie === k) as { id: string; nr: number; menge: number; produkt: ProduktVon<K> } | undefined

/** Zeichnet sich neu, sobald ein anderes Produkt an dieser Stelle steht. */
const Teil = ({ p, children }: { p: Position | undefined; children: ReactNode }) => <g key={p?.produkt.id ?? 'leer'} className={p ? 'strich' : 'leer'}>{children}</g>

function Nummer({ p, k, bei: [x, y], r = 30, onWahl }: { p: Position | undefined; k: Kategorie; bei: Punkt; r?: number; onWahl: BeiWahl | undefined }) {
  if (!p && !onWahl) return null
  return (
    <g className={p ? 'nummer' : 'nummer plus'} onClick={onWahl && (() => onWahl(k, p?.id))}>
      <circle cx={x} cy={y} r={r} />
      {p
        ? <text x={x} y={y} fontSize={r * 1.15} textAnchor="middle" dominantBaseline="central">{p.nr}</text>
        : <path d={`M${x - r * 0.45} ${y}h${r * 0.9}M${x} ${y - r * 0.45}v${r * 0.9}`} />}
    </g>
  )
}

/** Ohne `onWahl` nur zum Ansehen, dann fehlen auch die Plus auf leeren Plätzen. */
export function Zeichnung({ positionen, onWahl }: { positionen: Position[]; onWahl?: BeiWahl }) {
  const namen = positionen.map((p) => `${p.nr} ${p.produkt.modell}`).join(', ')
  return (
    <div className={onWahl ? 'zeichnung' : 'zeichnung fest'} role="img" aria-label={namen ? `Aufbauzeichnung mit Positionsnummern: ${namen}` : 'Leere Aufbauzeichnung mit Schreibtisch und PC'}>
      <Tisch positionen={positionen} onWahl={onWahl} />
      <Gehaeuse positionen={positionen} onWahl={onWahl} />
    </div>
  )
}

/* ---------- Schreibtisch, von vorne ---------- */

const ZOLL_MM = 25.4
const FUSS = 120
const TIEFE = 190

function Tisch({ positionen, onWahl }: { positionen: Position[]; onWahl: BeiWahl | undefined }) {
  const da = positionen.filter((p) => p.produkt.kategorie === 'monitor')
  const monitore: (Position | undefined)[] = da.length ? da : [undefined]
  const [tastatur, maus, headset, system] = [suche(positionen, 'tastatur'), suche(positionen, 'maus'), suche(positionen, 'headset'), suche(positionen, 'betriebssystem')]

  let x = 220
  let hoechster = 260
  const schirme: ReactNode[] = []
  for (const p of monitore) {
    // Bildschirme sind im Verhältnis 16:9 gebaut, daraus folgen Breite und Höhe.
    const diagonale = ((p?.produkt as ProduktVon<'monitor'> | undefined)?.daten.zoll ?? 24) * ZOLL_MM
    const breite = diagonale * 0.8716
    const hoehe = diagonale * 0.4903
    hoechster = Math.max(hoechster, hoehe + FUSS)
    for (let i = 0; i < (p?.menge ?? 1); i++) {
      const links = x
      schirme.push(
        <g key={`${p?.id}-${i}`}>
          <Teil p={p}>
            <rect pathLength={1} x={links} y={-FUSS - hoehe} width={breite} height={hoehe} rx={8} className="flaeche" />
            <path pathLength={1} d={`M${links + 14} ${-FUSS - 26}h${breite - 28}`} className="duenn" />
            <path pathLength={1} d={`M${links + breite / 2 - 26} ${-FUSS}v${FUSS + 24}h52v${-FUSS - 24}M${links + breite / 2 - 120} 24h240`} />
          </Teil>
          {i === 0 && <Nummer p={p} k="monitor" bei={[links + breite / 2, -FUSS - hoehe / 2]} r={38} onWahl={onWahl} />}
        </g>,
      )
      x += breite + 36
    }
  }
  const breite = Math.max(x - 36, 640)
  const mitte = 220 + (breite - 220) / 2
  const tasten = mitte - 250

  return (
    <svg viewBox={`-60 ${-hoechster - 30} ${breite + 120} ${hoechster + TIEFE + 110}`} style={{ flexGrow: breite + 120 }} aria-hidden="true">
      <path className="platte" d={`M0 0H${breite}L${breite + 40} ${TIEFE}H-40Z`} />
      <path d={`M-40 ${TIEFE}v26H${breite + 40}v-26M0 ${TIEFE + 26}v36M${breite} ${TIEFE + 26}v36`} className="ruhig" />
      {schirme}
      <Teil p={headset}>
        <path pathLength={1} d="M24 -40C24 -230 176 -230 176 -40" />
        <rect pathLength={1} x={4} y={-70} width={44} height={96} rx={20} className="flaeche" />
        <rect pathLength={1} x={152} y={-70} width={44} height={96} rx={20} className="flaeche" />
        <path pathLength={1} d="M30 26q10 34 56 34" />
      </Teil>
      <Nummer p={headset} k="headset" bei={[100, -108]} r={38} onWahl={onWahl} />
      <Teil p={tastatur}>
        <path pathLength={1} d={`M${tasten + 10} 70h400l10 76h-420z`} className="flaeche" />
        <path pathLength={1} d={`M${tasten + 14} 95h394M${tasten + 10} 120h402`} className="duenn" />
      </Teil>
      <Nummer p={tastatur} k="tastatur" bei={[tasten + 210, 108]} r={34} onWahl={onWahl} />
      <Teil p={maus}>
        <path pathLength={1} d={`M${tasten + 475} 146q-14 -76 34 -76q48 0 34 76q-34 14 -68 0z`} className="flaeche" />
      </Teil>
      <Nummer p={maus} k="maus" bei={[tasten + 509, 32]} r={34} onWahl={onWahl} />
      <Teil p={system}>
        <path pathLength={1} d={`M${tasten - 74} 96h52v28h-52zM${tasten - 22} 102h18v16h-18`} className="flaeche" />
      </Teil>
      <Nummer p={system} k="betriebssystem" bei={[tasten - 116, 110]} r={34} onWahl={onWahl} />
    </svg>
  )
}

/* ---------- PC, Blick durch die offene Seite ---------- */

function Gehaeuse({ positionen, onWahl }: { positionen: Position[]; onWahl: BeiWahl | undefined }) {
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
    <svg viewBox={`-14 -34 ${breite + 142} ${hoehe + 82}`} style={{ flexGrow: breite + 142 }} aria-hidden="true">
      <Teil p={t.gehaeuse}>
        <rect pathLength={1} width={breite} height={hoehe} rx={10} className="flaeche" />
        <path pathLength={1} d={`M20 ${hoehe}v16h46v-16M${breite - 66} ${hoehe}v16h46v-16`} />
        <path pathLength={1} d={`M10 ${hoehe - 112}H${breite - 10}`} className="duenn" />
      </Teil>
      <Teil p={t.board}><rect pathLength={1} x={bx} y={by} width={244} height={bh} rx={4} className="platine" /></Teil>
      <Teil p={t.cpu}><rect pathLength={1} x={bx + 84} y={by + 66} width={40} height={40} rx={3} className="flaeche" /></Teil>
      {t.cpu && !t.kuehler
        ? <circle cx={bx + 104} cy={by + 86} r={44} className="gestrichelt" />
        : <Teil p={t.kuehler}><path pathLength={1} d={`M${bx + 52} ${by + 26}h104v120h-104zM${bx + 68} ${by + 26}v120M${bx + 140} ${by + 26}v120`} /></Teil>}
      <Teil p={t.ram}>
        {Array.from({ length: riegel }, (_, i) => <rect key={i} pathLength={1} x={bx + 174 + i * 15} y={by + 14} width={8} height={133} rx={2} className="flaeche" />)}
      </Teil>
      <Teil p={t.ssd}><rect pathLength={1} x={bx + 76} y={by + 153} width={80} height={20} rx={3} className="flaeche" /></Teil>
      <Teil p={t.karte}>
        <rect pathLength={1} x={bx} y={by + 182} width={laenge} height={42} rx={4} className="flaeche kraeftig" />
        <path pathLength={1} d={`M${bx} ${by + 176}v60`} />
      </Teil>
      {platz && t.karte?.produkt.daten.laengeMm && (
        <g className="mass">
          <path d={`M${bx} ${by + 254}H${bx + platz}M${bx} ${by + 244}v20M${bx + platz} ${by + 244}v20M${bx + laenge} ${by + 230}v34`} />
          <text x={bx + 6} y={by + 284} fontSize={21}>{laenge} von {platz} mm Platz</text>
        </g>
      )}
      <Teil p={t.netzteil}>
        <rect pathLength={1} x={bx - 10} y={hoehe - 98} width={netzteil} height={86} rx={4} className="flaeche" />
        <circle pathLength={1} cx={bx - 10 + netzteil / 2} cy={hoehe - 55} r={32} className="duenn" />
      </Teil>
      {anker.map(([k, p, [x, y]], i) => {
        const ziel: Punkt = [spalte, 4 + i * abstand]
        return (
          <g key={k} className={p ? undefined : 'offen'}>
            <path className="hinweis" d={`M${x} ${y}L${ziel[0] - 26} ${ziel[1]}`} />
            <circle className="anker" cx={x} cy={y} r={5} />
            <Nummer p={p} k={k} bei={ziel} r={26} onWahl={onWahl} />
          </g>
        )
      })}
    </svg>
  )
}
