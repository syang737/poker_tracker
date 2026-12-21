import { describe, expect, it } from 'vitest'
import { slideDirection } from './navDirection'

describe('slideDirection', () => {
  it('follows tab order', () => {
    expect(slideDirection('/', '/insights')).toBe(1)
    expect(slideDirection('/settings', '/sessions')).toBe(-1)
    expect(slideDirection('/add', '/live')).toBe(1)
  })
  it('pushes into sub-pages and pops back out', () => {
    expect(slideDirection('/sessions', '/sessions/abc')).toBe(1)
    expect(slideDirection('/settings/venues', '/settings')).toBe(-1)
  })
})
