import { jahreSpaeter } from '../../logik/kauf'
import { leereNotizen, type Position, type Privat } from '../../logik/modell'
import { Begriff } from '../Begriff'
import { BetragFeld } from '../BetragFeld'
import { datum } from '../format'
import { TextFeld } from '../TextFeld'

const STATUS: Record<Position['status'], string> = { will: 'Will ich', bestellt: 'Bestellt', gekauft: 'Gekauft', habe: 'Habe ich' }

export const Status = ({ name, status, onChange }: { name: string; status: Position['status']; onChange: (neu: Position['status']) => void }) => (
  <select className="status" aria-label={`Status ${name}`} value={status} onChange={(e) => onChange(e.target.value as Position['status'])}>
    {Object.entries(STATUS).map(([wert, text]) => <option key={wert} value={wert}>{text}</option>)}
  </select>
)

/** Alles, was man zu einem Kauf später noch wissen will. Bleibt privat, auch beim Teilen. */
export function Kaufdaten({ id, name, position, onChange }: { id: string; name: string; position: Position; onChange: (neu: Partial<Privat>) => void }) {
  const angaben = position.privat ?? leereNotizen
  return (
    <div id={id} className="kaufdaten" role="group" aria-label={`${position.status === 'will' ? 'Notiz' : 'Kaufdaten'} ${name}`}>
      {position.status !== 'will' && (
        <>
          <BetragFeld label={position.menge > 1 ? `Bezahlt für alle ${position.menge}` : 'Bezahlt'} nullErlaubt wert={angaben.bezahltCent} onChange={(bezahltCent) => onChange({ bezahltCent })} />
          <TextFeld art="text" label="Händler" wert={angaben.haendler} onChange={(haendler) => onChange({ haendler })} />
          <TextFeld art="datum" label={position.status === 'bestellt' ? 'Bestellt am' : 'Gekauft am'} wert={angaben.kaufdatum} onChange={(kaufdatum) => onChange({ kaufdatum })} />
          <div>
            <TextFeld art="datum" label="Garantie bis" wert={angaben.garantieEnde} onChange={(garantieEnde) => onChange({ garantieEnde })} />
            {angaben.kaufdatum && !angaben.garantieEnde && (
              <button type="button" className="schlicht" onClick={() => onChange({ garantieEnde: jahreSpaeter(angaben.kaufdatum!, 2) })}>2 Jahre ab Kauf eintragen</button>
            )}
          </div>
          <p className="breit"><Begriff name="garantie">Garantie und Gewährleistung</Begriff></p>
        </>
      )}
      <div className="breit"><TextFeld art="mehrzeilig" label="Notiz" laenge={2000} wert={angaben.notiz} onChange={(notiz) => onChange({ notiz })} /></div>
      <p className="leise breit">Bleibt auf deinem Gerät und kommt beim Teilen nicht mit.</p>
    </div>
  )
}

/** Das Wichtigste in einer Zeile, damit man dafür nichts aufklappen muss. Leer, wenn nichts eingetragen ist. */
export function kaufInKurz({ status, privat }: Position): string {
  const { kaufdatum, haendler, garantieEnde, notiz } = privat ?? leereNotizen
  const kauf = [kaufdatum && `am ${datum(kaufdatum)}`, haendler && `bei ${haendler}`].filter(Boolean).join(' ')
  const teile = status === 'will' ? [] : [kauf && `${status === 'bestellt' ? 'Bestellt' : 'Gekauft'} ${kauf}`, garantieEnde && `Garantie bis ${datum(garantieEnde)}`]
  return [...teile, notiz && `Notiz: ${notiz.length > 80 ? `${notiz.slice(0, 80).trim()} …` : notiz}`].filter(Boolean).join(', ')
}
