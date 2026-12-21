import { describe, expect, it } from 'vitest'
import {
  applyFilters, breakdown, cumulative, currenciesUsed, DEFAULT_FILTERS, extremes, kpis, maxDrawdown, monthly, rangeBounds,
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
