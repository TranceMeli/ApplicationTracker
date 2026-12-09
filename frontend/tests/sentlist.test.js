import { beforeEach, describe, expect, it } from 'vitest'
import { buildSentCsv } from '../src/exporter'
import { setLocale } from '../src/i18n'
import { sentRows } from '../src/sentList'

beforeEach(() => setLocale('de'))

describe('sentRows', () => {
  const items = [
    { id: 1, company: 'Beta', date: '2026-10-01', kind: 'posting' },
    { id: 2, company: 'Alpha', date: '2026-11-05', kind: 'initiative' },
    { id: 3, company: 'Ohne Datum', date: null, kind: '' },
    { id: 4, company: 'Alpha Zwei', date: '2026-11-05', kind: 'agency' },
    { id: 5, company: 'Eigene Art', date: '2026-09-01', kind: 'Messe' },
  ]

  it('names the type, newest first, applications without a date last', () => {
    expect(sentRows(items).map((r) => [r.company, r.date, r.kind])).toEqual([
      ['Alpha', '2026-11-05', 'Initiativ'],
      ['Alpha Zwei', '2026-11-05', 'Vermittler'],
      ['Beta', '2026-10-01', 'Stelle'],
      ['Eigene Art', '2026-09-01', 'Messe'],
      ['Ohne Datum', '', ''],
    ])
  })

  it('tells where each one stands: no answer, answered but open, or the outcome', () => {
    const rows = sentRows([
      { id: 1, company: 'A', status: 'applied', date: '2026-11-01' },
      { id: 2, company: 'B', status: 'applied', response_date: '2026-11-10', date: '2026-10-01' },
      { id: 3, company: 'C', status: 'rejected', position: 'Dev', date: '2026-09-01' },
      { id: 4, company: 'D', status: 'ghosted', date: '2026-08-01' },
    ])
    expect(rows.map((r) => [r.company, r.position, r.outcome])).toEqual([
      ['A', '', 'Keine Antwort'],
      ['B', '', 'Antwort, offen'],
      ['C', 'Dev', 'Absage'],
      ['D', '', 'Ghosting'],
    ])
  })

  it('is empty without applications', () => {
    expect(sentRows([])).toEqual([])
    expect(sentRows()).toEqual([])
  })
})

describe('buildSentCsv', () => {
  it('has the columns company, position, applied on, type and status, with the date as ISO date for Excel', () => {
    const csv = buildSentCsv([{ company: 'Müller; "GmbH"', position: 'Dev', date: '2026-11-05', kind: 'Stelle', outcome: 'Absage' }])
    expect(csv).toBe('Unternehmen;Stelle;Beworben am;Art;Stand\r\n"Müller; ""GmbH""";Dev;2026-11-05;Stelle;Absage\r\n')
  })

  it('uses the English headers in English', () => {
    setLocale('en')
    expect(buildSentCsv([]).split('\r\n')[0]).toBe('Company;Position;Applied on;Type;Status')
  })
})
