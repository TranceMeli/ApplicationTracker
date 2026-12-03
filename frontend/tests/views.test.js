import { beforeEach, describe, expect, it } from 'vitest'
import { BUILTIN, addView, hasAny, loadViews, pickKnown, removeView, sameFilters, saveViews } from '../src/views'

beforeEach(() => localStorage.clear())

describe('sameFilters', () => {
  it('compares only the filters that are set', () => {
    expect(sameFilters({}, { search: '', due: false })).toBe(true)
    expect(sameFilters({ due: true }, { due: true, search: '' })).toBe(true)
    expect(sameFilters({ due: true }, { waiting: true })).toBe(false)
    expect(sameFilters({ status: 'applied' }, { status: 'interview' })).toBe(false)
  })

  it('knows when nothing is selected', () => {
    expect(hasAny({})).toBe(false)
    expect(hasAny({ search: 'acme' })).toBe(true)
  })
})

describe('built in views', () => {
  it('start with all and have unique ids', () => {
    expect(BUILTIN[0].filters).toEqual({})
    expect(new Set(BUILTIN.map((v) => v.id)).size).toBe(BUILTIN.length)
  })
})

describe('pickKnown', () => {
  it('keeps only set filters of a known type', () => {
    expect(pickKnown({ status: 'applied', due: false, kind: '', search: 5, unknown: 'x', favorite: true })).toEqual({ status: 'applied', favorite: true })
  })
})

describe('addView and removeView', () => {
  it('adds a view with the filters that are set', () => {
    const list = addView([], '  Stellen im Gespräch ', { status: 'interview', kind: 'posting', due: false }, 'a')
    expect(list).toEqual([{ id: 'a', name: 'Stellen im Gespräch', filters: { status: 'interview', kind: 'posting' } }])
  })

  it('replaces a view with the same name, ignoring case', () => {
    let list = addView([], 'Offen', { status: 'applied' }, 'a')
    list = addView(list, 'OFFEN', { status: 'interview' }, 'b')
    expect(list).toHaveLength(1)
    expect(list[0].filters).toEqual({ status: 'interview' })
  })

  it('shortens very long names and removes by id', () => {
    const list = addView([], 'x'.repeat(100), {}, 'a')
    expect(list[0].name).toHaveLength(40)
    expect(removeView(list, 'a')).toEqual([])
  })
})

describe('storage', () => {
  it('round trips and ignores broken data', () => {
    saveViews([{ id: 'a', name: 'Test', filters: { due: true } }])
    expect(loadViews()).toEqual([{ id: 'a', name: 'Test', filters: { due: true } }])
    localStorage.setItem('tracker.views', '{not json')
    expect(loadViews()).toEqual([])
    localStorage.setItem('tracker.views', JSON.stringify([{ id: 1 }, { id: 'b', name: ' ', filters: {} }, { id: 'c', name: 'Ok', filters: { due: true, junk: 1 } }]))
    expect(loadViews()).toEqual([{ id: 'c', name: 'Ok', filters: { due: true } }])
  })
})
