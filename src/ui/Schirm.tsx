import { fpsTabellen } from '../fps-daten'
import type { Bild } from '../logik/betrieb'
import type { Spiel, Zweck } from '../logik/modell'

/** Was am Bildschirm zu sehen ist. Rechtecke in Prozent der Bildfläche: links, oben, Breite, Höhe, Ton. */
type Feld = [number, number, number, number, 'hell' | 'matt' | 'satt']

const zeilen = (x: number, y: number, breiten: number[], abstand = 11): Feld[] => breiten.map((b, i) => [x, y + i * abstand, b, 4, 'matt'])
const SCHREIBTISCH: Feld[] = [[12, 14, 52, 58, 'hell'], [12, 14, 52, 9, 'satt'], [50, 32, 38, 46, 'hell'], [50, 32, 38, 9, 'satt'], [0, 91, 100, 9, 'matt']]
const TEXT: Feld[] = [[8, 8, 46, 84, 'hell'], [14, 16, 26, 7, 'satt'], ...zeilen(14, 32, [34, 32, 34, 28, 33, 18]), [62, 8, 30, 38, 'hell'], [67, 28, 5, 12, 'satt'], [75, 20, 5, 20, 'satt'], [83, 14, 5, 26, 'satt'], ...zeilen(62, 58, [30, 26, 29])]
const CODE: Feld[] = [[0, 0, 22, 100, 'hell'], ...zeilen(4, 12, [13, 10, 14, 9, 12]), [30, 12, 22, 4, 'satt'], [35, 23, 34, 4, 'matt'], [35, 34, 18, 4, 'satt'], [40, 45, 40, 4, 'matt'], [40, 56, 27, 4, 'matt'], [35, 67, 12, 4, 'satt'], [30, 78, 8, 4, 'matt']]
const SCHNITT: Feld[] = [[24, 7, 52, 48, 'hell'], [46, 25, 8, 12, 'satt'], [4, 64, 40, 9, 'satt'], [46, 64, 26, 9, 'matt'], [74, 64, 20, 9, 'satt'], [4, 77, 58, 9, 'matt'], [64, 77, 30, 9, 'matt'], [54, 60, 1, 32, 'satt']]
const CHAT: Feld[] = [[4, 8, 62, 62, 'hell'], [31, 32, 8, 14, 'satt'], [72, 8, 24, 84, 'hell'], ...zeilen(75, 15, [16, 12, 18, 10, 15, 17]), [4, 78, 30, 8, 'matt']]
const MUSTER: Record<Zweck, Feld[]> = { gaming: SCHREIBTISCH, office: TEXT, schule: TEXT, programmieren: CODE, server: CODE, video: SCHNITT, streaming: CHAT }

export const spielname = (spiel: Spiel) => fpsTabellen.spiele.find((s) => s.id === spiel)?.name ?? spiel

type Props = { x: number; y: number; breite: number; hoehe: number; bild: Bild | null; nebenbei?: boolean }

/** Ein Bildschirm: aus, solange kein Bild ankommt. `nebenbei` ist jeder weitere Monitor, dort steht nur der Schreibtisch. */
export function Schirm({ x, y, breite, hoehe, bild, nebenbei = false }: Props) {
  if (!bild) return <text className="kein-signal" x={x + breite / 2} y={y + hoehe / 2} fontSize={34} textAnchor="middle" dominantBaseline="central">Kein Signal</text>
  return (
    <g className="schirm">
      <rect x={x} y={y} width={breite} height={hoehe} rx={3} className="licht" />
      {bild.art === 'spiel' && !nebenbei ? (
        <>
          <text x={x + 26} y={y + 74} fontSize={62}>{bild.von} bis {bild.bis} FPS</text>
          <text x={x + 26} y={y + 118} fontSize={34} className="matt">geschätzt</text>
          <text x={x + 26} y={y + hoehe - 28} fontSize={40}>{spielname(bild.spiel)}</text>
        </>
      ) : (bild.art === 'muster' && bild.zweck && !nebenbei ? MUSTER[bild.zweck] : SCHREIBTISCH).map(([l, o, b, h, ton], i) => (
        <rect key={i} x={x + (l / 100) * breite} y={y + (o / 100) * hoehe} width={(b / 100) * breite} height={(h / 100) * hoehe} className={ton} />
      ))}
    </g>
  )
}
