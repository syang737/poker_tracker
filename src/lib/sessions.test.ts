import { describe, expect, it } from 'vitest'
import { dayLabel, groupByMonth, limitGroups, matchesSearch, recentStakes, venuesByRecency } from './sessions'
import type { Session, Venue } from './types'

const s = (date: string, net: number, extra: Partial<Session> = {}) =>
  ({ date, net, currency: 'USD', venue_id: 'a', format: 'cash', stakes: '1/2', games: ['NLH'], tags: [], notes: null, ...extra }) as Session

describe('groupByMonth', () => {
  it('groups consecutive months and sums net', () => {
    const g = groupByMonth([s('2026-11-30', -1781.24), s('2026-11-02', 100), s('2026-10-31', 4430.32)])
    expect(g.map((x) => [x.key, x.label, x.totals, x.sessions.length])).toEqual([
      ['2026-11', 'November 2026', { USD: -1681.24 }, 2],
      ['2026-10', 'October 2026', { USD: 4430.32 }, 1],
    ])
  })
})

describe('venuesByRecency', () => {
  it('orders by last played, skips archived, then alphabetical', () => {
    const venues = [
      { id: 'a', name: 'Tufts', archived: false },
      { id: 'b', name: 'Aria', archived: false },
      { id: 'c', name: 'Old', archived: true },
      { id: 'd', name: 'Zed', archived: false },
    ] as Venue[]
    const sessions = [s('2026-01-01', 0, { venue_id: 'a' }), s('2026-02-01', 0, { venue_id: 'd' })]
    expect(venuesByRecency(venues, sessions).map((v) => v.name)).toEqual(['Zed', 'Tufts', 'Aria'])
  })
})

describe('recentStakes', () => {
  it('returns distinct stakes for the format, newest first', () => {
    const list = [s('3', 0, { stakes: '1/3' }), s('2', 0, { stakes: '1/2' }), s('1', 0, { stakes: '1/3' })]
    expect(recentStakes(list, 'cash')).toEqual(['1/3', '1/2'])
  })
})

describe('dayLabel', () => {
  it('formats without timezone drift', () => {
    expect(dayLabel('2022-11-28')).toBe('Mon, Nov 28')
  })
})

describe('matchesSearch', () => {
  it('matches all terms across venue, stakes, notes, tags', () => {
    const x = s('2026-01-01', 0, { notes: 'Bryant Apt', tags: ['home'] })
    expect(matchesSearch(x, 'Home Game', 'bryant 1/2')).toBe(true)
    expect(matchesSearch(x, 'Home Game', 'aria')).toBe(false)
  })
})

describe('lastRealSession', () => {
  it('skips monthly-summary rows', async () => {
    const { lastRealSession } = await import('./sessions')
    const list = [
      s('2026-11-30', 1, { status: 'completed', tags: ['monthly-summary'], venue_id: 'tiny' }),
      s('2026-10-01', 1, { status: 'completed', venue_id: 'home' }),
    ]
    expect(lastRealSession(list)?.venue_id).toBe('home')
  })
})

describe('limitGroups', () => {
  it('cuts across months but keeps each month\'s full count', () => {
    const g = groupByMonth([s('2026-11-30', 1), s('2026-11-02', 2), s('2026-10-31', 3), s('2026-09-01', 4)])
    expect(limitGroups(g, 3).map((x) => [x.key, x.sessions.length, x.count])).toEqual([['2026-11', 2, 2], ['2026-10', 1, 1]])
    expect(limitGroups(g, Infinity)).toHaveLength(3)
  })
})
