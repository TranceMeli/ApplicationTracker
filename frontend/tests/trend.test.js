import { describe, expect, it } from 'vitest'
import { sentTrend } from '../src/trend'

const at = (date) => ({ date })

describe('sentTrend', () => {
  it('compares the last 30 days with the 30 days before', () => {
    const items = [at('2026-11-20'), at('2026-11-01'), at('2026-10-22'), at('2026-10-20'), at('2026-09-25')]
    expect(sentTrend(items, '2026-11-20')).toEqual({ recent: 3, before: 2, diff: 1 })
  })

  it('ignores applications without a date and dates in the future or too long ago', () => {
    const items = [{ date: null }, {}, at('2026-12-01'), at('2026-08-01')]
    expect(sentTrend(items, '2026-11-20')).toEqual({ recent: 0, before: 0, diff: 0 })
  })

  it('draws the border at exactly 30 days', () => {
    expect(sentTrend([at('2026-10-22')], '2026-11-20').recent).toBe(1) // 29 days ago
    expect(sentTrend([at('2026-10-21')], '2026-11-20')).toMatchObject({ recent: 0, before: 1 }) // 30 days ago
  })
})
