import { describe, expect, it } from 'vitest'
import { breakSeconds, endPatch, formatClock, pausePatch, playedSeconds, rebuyPatch, resumePatch, startInput } from './live'
import type { Session } from './types'

const t = (hhmm: string) => new Date(`2026-12-21T${hhmm}:00Z`)
const live = (over: Partial<Session> = {}) =>
  ({
    status: 'active', start_at: t('20:00').toISOString(), end_at: null, break_min: 0, paused_at: null,
    buy_in: 300, cash_out: null, net: null, ...over,
  }) as Session

describe('clock', () => {
  it('counts played time minus breaks, including a running break', () => {
    expect(playedSeconds(live(), t('21:30'))).toBe(5400)
    expect(playedSeconds(live({ break_min: 15 }), t('21:30'))).toBe(4500)
    const paused = live({ break_min: 15, paused_at: t('21:00').toISOString() })
    expect(breakSeconds(paused, t('21:30'))).toBe(45 * 60)
    expect(playedSeconds(paused, t('21:30'))).toBe(45 * 60) // clock is frozen while paused
    expect(playedSeconds(paused, t('22:30'))).toBe(45 * 60)
  })
  it('formats as H:MM:SS', () => {
    expect(formatClock(0)).toBe('0:00:00')
    expect(formatClock(425)).toBe('0:07:05')
    expect(formatClock(12 * 3600)).toBe('12:00:00')
  })
})

describe('pause / resume', () => {
  it('folds the break into break_min on resume', () => {
    const s = live({ break_min: 10, ...pausePatch(t('21:00')) } as Partial<Session>)
    expect(resumePatch(s, t('21:20'))).toEqual({ paused_at: null, break_min: 30 })
  })
})

describe('rebuy', () => {
  it('adds to buy-in', () => {
    expect(rebuyPatch(live(), 200.5)).toEqual({ buy_in: 500.5 })
  })
})

describe('end', () => {
  it('computes net and duration, closing any running break at end time', () => {
    const s = live({ buy_in: 500, break_min: 10, paused_at: t('23:00').toISOString() })
    const p = endPatch(s, 1234.5, t('23:30'))
    expect(p).toMatchObject({ status: 'completed', cash_out: 1234.5, net: 734.5, break_min: 40, paused_at: null, duration_min: 170 })
    expect(p.end_at).toBe(t('23:30').toISOString())
  })
  it('handles a bust (cash-out 0)', () => {
    expect(endPatch(live(), 0, t('21:00')).net).toBe(-300)
  })
})

describe('startInput', () => {
  it('creates an active session with today’s local date and no result', () => {
    const now = new Date(2026, 11, 21, 23, 30) // local time
    const s = startInput({ venueId: 'v', isOnline: false, format: 'cash', games: ['NLH'], stakes: '1/3', currency: 'USD', buyIn: 300 }, now)
    expect(s).toMatchObject({ status: 'active', date: '2026-12-21', buy_in: 300, net: null, big_blind: 3 })
  })
})
