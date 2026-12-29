import { describe, expect, test } from 'vitest'
import { kamVon, waehlen, zerlege } from '../src/ui/route'

describe('Adressen', () => {
  test('das Auswahlfenster liegt über der Seite, von der es kommt', () => {
    expect(zerlege(['jetzt', 'waehlen', 'ssd', 'ssd-2'])).toEqual({ basis: ['jetzt'], auswahl: { kategorie: 'ssd', platz: 'ssd-2' } })
    expect(zerlege(['waehlen', 'maus'])).toEqual({ basis: [], auswahl: { kategorie: 'maus', platz: undefined } })
    expect(zerlege(['assistent', 'vorhanden'])).toEqual({ basis: ['assistent', 'vorhanden'], auswahl: null })
  })

  test('Unsinn in der Adresse öffnet kein Fenster', () => {
    expect(zerlege(['waehlen', 'toaster'])).toEqual({ basis: [], auswahl: null })
    expect(zerlege(['waehlen'])).toEqual({ basis: [], auswahl: null })
  })

  test('erzeugte Adressen lassen sich wieder lesen', () => {
    const pfad = (a: string) => a.replace('#/', '').split('/')
    expect(zerlege(pfad(waehlen('', 'monitor', 'monitor-neben')))).toEqual({ basis: [], auswahl: { kategorie: 'monitor', platz: 'monitor-neben' } })
    expect(zerlege(pfad(waehlen('jetzt', 'cpu')))).toEqual({ basis: ['jetzt'], auswahl: { kategorie: 'cpu', platz: undefined } })
  })

  test('Schließen geht nur dann im Verlauf zurück, wenn dort auch die Seite unter dem Fenster liegt', () => {
    const seite = 'https://beispiel.at/setup-planer/'
    expect(kamVon(`${seite}#/jetzt`, ['jetzt'])).toBe(true)
    expect(kamVon(seite, [])).toBe(true)
    expect(kamVon(`${seite}#/`, [])).toBe(true)
    // Direkt aufgerufen oder von einer anderen Seite her
    expect(kamVon(null, ['jetzt'])).toBe(false)
    expect(kamVon(`${seite}#/`, ['jetzt'])).toBe(false)
    expect(kamVon(`${seite}#/jetzt/waehlen/cpu`, ['jetzt'])).toBe(false)
  })
})
