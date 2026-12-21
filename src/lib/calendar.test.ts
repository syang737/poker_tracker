import { describe, expect, it } from 'vitest'
import { addDaysIso, friendlyDate, monthGrid, shiftMonth } from './calendar'

describe('calendar', () => {
  it('builds Sunday-first weeks padded with neighbouring days', () => {
    const g = monthGrid(2026, 11) // December 2026 starts on a Tuesday
    expect(g[0].map((d) => d.day)).toEqual([29, 30, 1, 2, 3, 4, 5])
    expect(g[0][0].inMonth).toBe(false)
    expect(g.at(-1)!.at(-1)!.iso).toBe('2027-01-02')
    expect(g.length).toBe(5)
  })
  it('shifts days and months across boundaries', () => {
    expect(addDaysIso('2026-03-01', -1)).toBe('2026-02-28')
    expect(shiftMonth(2026, 0, -1)).toEqual({ y: 2025, m: 11 })
  })
  it('labels nearby dates', () => {
    expect(friendlyDate('2026-12-21', '2026-12-21')).toBe('Today')
    expect(friendlyDate('2026-12-20', '2026-12-21')).toBe('Yesterday')
    expect(friendlyDate('2025-12-20', '2026-12-21')).toBe('Sat, Dec 20, 2025')
  })
})
