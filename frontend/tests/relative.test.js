import { beforeEach, describe, expect, it } from 'vitest'
import { setLocale } from '../src/i18n'
import { overdueText, relativeDay } from '../src/relative'

describe('relativeDay', () => {
  beforeEach(() => setLocale('de'))

  it('names today, tomorrow and yesterday', () => {
    expect(relativeDay('2026-11-20', '2026-11-20')).toBe('heute')
    expect(relativeDay('2026-11-21', '2026-11-20')).toBe('morgen')
    expect(relativeDay('2026-11-19', '2026-11-20')).toBe('gestern')
  })

  it('counts the days into the future and the past', () => {
    expect(relativeDay('2026-11-24', '2026-11-20')).toBe('in 4 Tagen')
    expect(relativeDay('2026-11-12', '2026-11-20')).toBe('vor 8 Tagen')
  })

  it('works across the change to summer time', () => {
    expect(relativeDay('2026-04-01', '2026-03-25')).toBe('in 7 Tagen')
  })

  it('is empty without a date and reads full timestamps', () => {
    expect(relativeDay('')).toBe('')
    expect(relativeDay('2026-11-12T10:30:00Z', '2026-11-20')).toBe('vor 8 Tagen')
  })

  it('speaks English when the language is English', () => {
    setLocale('en')
    expect(relativeDay('2026-11-24', '2026-11-20')).toBe('in 4 days')
    expect(relativeDay('2026-11-12', '2026-11-20')).toBe('8 days ago')
  })
})

describe('overdueText', () => {
  beforeEach(() => setLocale('de'))

  it('says how late a follow up is', () => {
    expect(overdueText('2026-11-17', '2026-11-20')).toBe('fällig seit 3 Tagen')
    expect(overdueText('2026-11-19', '2026-11-20')).toBe('fällig seit 1 Tag')
    expect(overdueText('2026-11-20', '2026-11-20')).toBe('heute fällig')
  })
})
