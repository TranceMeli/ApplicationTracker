import { describe, expect, it } from 'vitest'
import { addDays, addMonths, buildEvents, eventsOn, monthWeeks, overdueEvents, weekDays, weekStart } from '../src/calendarView'

describe('days and weeks', () => {
  it('adds days across the end of a month and a year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('moves by months and lands on the first of the month', () => {
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-01')
    expect(addMonths('2026-01-31', -1)).toBe('2025-12-01')
  })

  it('starts the week on Monday, also when the day is a Sunday', () => {
    expect(weekStart('2026-12-03')).toBe('2026-11-30') // a Thursday
    expect(weekStart('2026-12-06')).toBe('2026-11-30') // the Sunday of that week
    expect(weekStart('2026-11-30')).toBe('2026-11-30')
    expect(weekDays('2026-12-03')).toEqual(['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06'])
  })
})

describe('the month grid', () => {
  it('shows whole weeks from Monday to Sunday and marks the days of the other months', () => {
    const weeks = monthWeeks('2026-12-03')
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks[0][0]).toEqual({ iso: '2026-11-30', day: 30, inMonth: false })
    expect(weeks[0][1]).toEqual({ iso: '2026-12-01', day: 1, inMonth: true })
    expect(weeks.flat().filter((d) => d.inMonth)).toHaveLength(31)
    expect(weeks.at(-1).at(-1).iso).toBe('2027-01-03')
  })

  it('needs only four weeks when a February starts on a Monday', () => {
    expect(monthWeeks('2027-02-10')).toHaveLength(4) // 1 February 2027 is a Monday, 28 days
  })

  it('can need six weeks', () => {
    expect(monthWeeks('2026-08-10')).toHaveLength(6) // 1 August 2026 is a Saturday, 31 days
  })
})

describe('the events', () => {
  const items = [
    { id: 1, company: 'Alpha', status: 'applied', follow_up: '2026-12-09', interview_date: null },
    { id: 2, company: 'Beta', status: 'interview', follow_up: '2026-12-09', interview_date: '2026-12-09' },
    { id: 3, company: 'Gamma', status: 'rejected', follow_up: '2026-12-01', interview_date: null },
    { id: 4, company: 'Delta', status: 'planned', tasks: [{ id: 7, text: 'Anschreiben', done: false, due_date: '2026-12-09' }, { id: 8, text: 'CV', done: true, due_date: '2026-12-09' }, { id: 9, text: 'Ohne Datum', done: false, due_date: null }] },
  ]

  it('takes interviews, follow ups that are still awaited and open tasks with a date', () => {
    const events = buildEvents(items)
    expect(events.map((e) => [e.kind, e.company])).toEqual([
      ['interview', 'Beta'], // on the same day interviews come first, then follow ups, then tasks
      ['followUp', 'Alpha'],
      ['task', 'Delta'],
    ])
    expect(events[2].text).toBe('Anschreiben')
  })

  it('does not take a follow up of an application that is closed or only planned', () => {
    expect(buildEvents(items).some((e) => e.company === 'Gamma')).toBe(false)
  })

  it('finds the events of a day', () => {
    expect(eventsOn(buildEvents(items), '2026-12-09')).toHaveLength(3)
    expect(eventsOn(buildEvents(items), '2026-12-10')).toEqual([])
  })

  it('calls follow ups and tasks overdue after their day, but not a past interview', () => {
    const events = buildEvents([
      { id: 1, company: 'Alpha', status: 'applied', follow_up: '2026-11-20' },
      { id: 2, company: 'Beta', status: 'interview', interview_date: '2026-11-20' },
      { id: 3, company: 'Gamma', status: 'applied', follow_up: '2026-12-03' },
    ])
    expect(overdueEvents(events, '2026-12-03').map((e) => e.company)).toEqual(['Alpha'])
  })
})
