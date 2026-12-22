import { describe, expect, it } from 'vitest'
import {
  applyFilters, breakdown, filterChoices, cumulative, currenciesUsed, DEFAULT_FILTERS, extremes, kpis, maxDrawdown, monthly, rangeBounds,
  rankings, streaks, topMonths, topSessions,
  type Filters,
} from './stats'
import type { Session, Venue } from './types'

const s = (date: string, net: number, extra: Partial<Session> = {}) =>
  ({
    status: 'completed', date, net, currency: 'USD', venue_id: 'a', format: 'cash', stakes: '1/2', games: ['NLH'],
    tags: [], is_online: false, duration_min: null, ...extra,
  }) as Session

const F: Filters = { ...DEFAULT_FILTERS, currency: 'USD' }
const TODAY = '2026-12-21'

describe('rangeBounds', () => {
  it('rolling windows are inclusive of today', () => {
    expect(rangeBounds('30d', TODAY)).toEqual(['2026-11-22', TODAY])
    expect(rangeBounds('y2025', TODAY)).toEqual(['2025-01-01', '2025-12-31'])
    expect(rangeBounds('all', TODAY)).toEqual([null, null])
  })
})

describe('applyFilters', () => {
  const rows = [
    s('2026-12-01', 100),
    s('2026-12-02', 50, { currency: 'CNY' }),
    s('2026-12-03', -20, { format: 'table_game', games: ['Blackjack'] }),
    s('2026-12-04', 0, { status: 'active', net: null }),
    s('2025-06-01', 30, { is_online: true, games: ['NLH', 'PLO'] }),
  ]
  it('keeps completed poker sessions in one currency by default', () => {
    expect(applyFilters(rows, F, TODAY).map((r) => r.net)).toEqual([100, 30])
  })
  it('filters by range, online, game bucket and format', () => {
    expect(applyFilters(rows, { ...F, range: 'y2025' }, TODAY).map((r) => r.net)).toEqual([30])
    expect(applyFilters(rows, { ...F, online: 'live' }, TODAY).map((r) => r.net)).toEqual([100])
    expect(applyFilters(rows, { ...F, game: 'Mixed' }, TODAY).map((r) => r.net)).toEqual([30])
    expect(applyFilters(rows, { ...F, format: 'table_game' }, TODAY).map((r) => r.net)).toEqual([-20])
    expect(applyFilters(rows, { ...F, currency: 'CNY' }, TODAY).map((r) => r.net)).toEqual([50])
  })
})

describe('currenciesUsed', () => {
  it('orders by session count', () => {
    expect(currenciesUsed([s('2026-01-01', 1, { currency: 'CNY' }), s('2026-01-02', 1), s('2026-01-03', 1)])).toEqual(['USD', 'CNY'])
  })
})

describe('kpis', () => {
  it('computes per-session stats, excluding monthly-summary rows from them but not from net', () => {
    const k = kpis([
      s('2026-01-01', 300, { duration_min: 120 }),
      s('2026-01-02', -100, { duration_min: 240 }),
      s('2026-01-03', 100),
      s('2026-01-31', 1000, { tags: ['monthly-summary'] }),
    ])
    expect(k.net).toBe(1300)
    expect(k.sessions).toBe(3)
    expect(k.summaryRows).toBe(1)
    expect(k.wins).toBe(2)
    expect(k.winRate).toBeCloseTo(2 / 3)
    expect(k.avg).toBe(100)
    expect(k.stdDev).toBe(200) // sample SD of 300, -100, 100
    expect(k.minutes).toBe(360)
    expect(k.timedSessions).toBe(2)
    expect(k.perHour).toBe(33.33) // 200 over 6h
  })
  it('handles empty input', () => {
    expect(kpis([])).toMatchObject({ net: 0, sessions: 0, winRate: null, avg: null, stdDev: null, perHour: null })
  })
})

describe('cumulative / extremes / drawdown', () => {
  const pts = cumulative([s('2026-01-03', -500), s('2026-01-01', 200), s('2026-01-01', 100), s('2026-01-05', 400)])
  it('one point per day, oldest first', () => {
    expect(pts).toEqual([
      { date: '2026-01-01', net: 300, cum: 300 },
      { date: '2026-01-03', net: -500, cum: -200 },
      { date: '2026-01-05', net: 400, cum: 200 },
    ])
  })
  it('finds peak, trough and max drawdown', () => {
    expect(extremes(pts)).toEqual({ peak: 0, trough: 1 })
    expect(maxDrawdown(pts)).toBe(500)
    expect(maxDrawdown(cumulative([s('2026-01-01', -50)]))).toBe(50)
    expect(extremes([])).toBeNull()
  })
})

describe('monthly', () => {
  it('fills empty months with zero, across a year boundary', () => {
    expect(monthly([s('2026-02-10', 5, { tags: ['monthly-summary'] }), s('2025-11-01', 10), s('2025-11-20', -3)])).toEqual([
      { key: '2025-11', net: 7, sessions: 2, summaryRows: 0 },
      { key: '2025-12', net: 0, sessions: 0, summaryRows: 0 },
      { key: '2026-01', net: 0, sessions: 0, summaryRows: 0 },
      { key: '2026-02', net: 5, sessions: 0, summaryRows: 1 },
    ])
  })
})

describe('breakdown', () => {
  const venues = [{ id: 'a', name: 'Aria' }, { id: 'b', name: 'Bellagio' }] as Venue[]
  const rows = [
    s('2026-01-01', 100, { venue_id: 'a', duration_min: 60 }),
    s('2026-01-02', -300, { venue_id: 'b', games: ['NLH', 'PLO'] }),
    s('2026-01-03', 50, { venue_id: 'a', is_online: true, tags: ['monthly-summary'] }),
  ]
  it('groups by venue, best first, with $/hr from timed sessions', () => {
    expect(breakdown(rows, 'venue', venues).map((r) => [r.label, r.net, r.sessions, r.rows, r.perHour])).toEqual([
      ['Aria', 150, 1, 2, 100],
      ['Bellagio', -300, 1, 1, null],
    ])
  })
  it('groups by game bucket and live/online', () => {
    expect(breakdown(rows, 'game', venues).map((r) => r.label)).toEqual(['NLH', 'Mixed'])
    expect(breakdown(rows, 'online', venues).map((r) => [r.label, r.net])).toEqual([['Online', 50], ['Live', -200]])
  })
})

describe('rankings', () => {
  const venues = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }] as Venue[]
  const rows = breakdown([
    s('2026-01-01', 100, { venue_id: 'a' }), s('2026-01-02', 100, { venue_id: 'a' }),
    s('2026-01-03', 500, { venue_id: 'b' }),
    s('2026-01-04', 300, { venue_id: 'c' }), s('2026-01-05', -100, { venue_id: 'c' }),
  ], 'venue', venues)
  it('applies the minimum sample and ranks by the metric', () => {
    expect(rankings(rows, 'net', 2)).toMatchObject({ ranked: [{ label: 'A', net: 200 }, { label: 'C', net: 200 }], hidden: 1 })
    expect(rankings(rows, 'avg', 1).ranked.map((r) => [r.label, r.avg])).toEqual([['B', 500], ['A', 100], ['C', 100]])
    expect(rankings(rows, 'perHour', 1)).toMatchObject({ ranked: [], fallback: false }) // no lengths logged
    // Nobody meets the minimum: rank everyone rather than show nothing.
    expect(rankings(rows, 'net', 99)).toMatchObject({ fallback: true, hidden: 0 })
    expect(rankings(rows, 'net', 99).ranked.map((r) => r.label)).toEqual(['B', 'A', 'C'])
  })
})

describe('topSessions / topMonths', () => {
  const rows = [s('2026-01-01', 100), s('2026-01-02', -50), s('2026-01-03', 900, { tags: ['monthly-summary'] }), s('2026-02-01', 300)]
  it('ranks individual sessions only', () => {
    expect(topSessions(rows, 5, 1).map((r) => r.net)).toEqual([300, 100])
    expect(topSessions(rows, 5, -1).map((r) => r.net)).toEqual([-50])
  })
  it('ranks months with play', () => {
    const m = monthly(rows)
    expect(topMonths(m, 1, 1).map((x) => x.key)).toEqual(['2026-01'])
    expect(topMonths(m, 3, -1)).toEqual([])
  })
})

describe('streaks', () => {
  it('finds longest and current runs; break-even ends a run', () => {
    const r = streaks([
      s('2026-01-01', 10), s('2026-01-02', 20), s('2026-01-03', 30),
      s('2026-01-04', -5), s('2026-01-05', 0), s('2026-01-06', -1), s('2026-01-07', -2),
    ])
    expect(r.longestWin).toEqual({ length: 3, net: 60, from: '2026-01-01', to: '2026-01-03' })
    expect(r.longestLoss).toEqual({ length: 2, net: -3, from: '2026-01-06', to: '2026-01-07' })
    expect(r.current).toMatchObject({ sign: -1, length: 2 })
  })
  it('orders same-day sessions by start time', () => {
    const r = streaks([s('2026-01-01', -1, { start_at: '2026-01-01T20:00:00Z' }), s('2026-01-01', 5, { start_at: '2026-01-01T10:00:00Z' })])
    expect(r.current).toMatchObject({ sign: -1, length: 1 })
  })
})

describe('filterChoices', () => {
  it('orders each list by absolute net', () => {
    const venues = [{ id: 'a', name: 'Aria' }, { id: 'b', name: 'Bellagio' }, { id: 'c', name: 'Cosmo' }] as Venue[]
    const c = filterChoices([
      s('2026-01-01', 100, { venue_id: 'a', stakes: '1/2' }),
      s('2026-01-02', -500, { venue_id: 'b', stakes: '2/5', tags: ['trip'] }),
      s('2026-01-03', 300, { venue_id: 'c', stakes: '1/2' }),
    ], venues)
    expect(c.venues.map((x) => [x.label, x.net])).toEqual([['Bellagio', -500], ['Cosmo', 300], ['Aria', 100]])
    expect(c.stakes.map((x) => x.value)).toEqual(['2/5', '1/2'])
    expect(c.tags).toEqual([{ value: 'trip', label: '#trip', net: -500 }])
  })
})
