import { describe, expect, it } from 'vitest'
import { durationMinutes, emptyForm, formFromSession, validateForm, type SessionFormValues } from './sessionForm'
import type { Session } from './types'

const base = (over: Partial<SessionFormValues> = {}): SessionFormValues => ({
  ...emptyForm(),
  date: '2026-12-01',
  venueId: 'v1',
  stakes: '1/2',
  ...over,
})

describe('validateForm', () => {
  it('computes net from buy-in and cash-out', () => {
    const r = validateForm(base({ buyIn: '400', cashOut: '707.23' }))
    expect(r.ok && r.input.net).toBe(307.23)
    expect(r.ok && r.input.big_blind).toBe(2)
  })

  it('accepts net-only results with a loss toggle', () => {
    const r = validateForm(base({ resultMode: 'net', netAmount: '741.05', won: false }))
    expect(r.ok && [r.input.net, r.input.buy_in, r.input.cash_out]).toEqual([-741.05, null, null])
  })

  it('treats a typed minus sign in net mode as authoritative only via the toggle', () => {
    const r = validateForm(base({ resultMode: 'net', netAmount: '-50', won: true }))
    expect(r.ok && r.input.net).toBe(50)
  })

  it('makes duration optional but validates it when given', () => {
    expect(validateForm(base({ buyIn: '1', cashOut: '1' })).ok).toBe(true)
    const r = validateForm(base({ buyIn: '1', cashOut: '1', hours: '4:30' }))
    expect(r.ok && r.input.duration_min).toBe(270)
    expect(validateForm(base({ buyIn: '1', cashOut: '1', hours: 'long' })).ok).toBe(false)
  })

  it('reports missing fields', () => {
    const r = validateForm(base({ venueId: '', games: [] }))
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['buyIn', 'cashOut', 'games', 'venueId'])
  })

  it('drops stakes for table games', () => {
    const r = validateForm(base({ format: 'table_game', games: ['Blackjack'], buyIn: '100', cashOut: '0' }))
    expect(r.ok && [r.input.stakes, r.input.big_blind]).toEqual([null, null])
  })
})

describe('formFromSession round trip', () => {
  it('restores a net-only session as net mode', () => {
    const s = {
      date: '2025-08-21', venue_id: 'v1', is_online: false, format: 'cash', games: ['NLH'], stakes: '1/3',
      buy_in: null, cash_out: null, net: -741.05, tags: [], notes: null,
      start_at: null, end_at: null, break_min: 0, duration_min: 300,
    } as unknown as Session
    const f = formFromSession(s)
    expect([f.resultMode, f.netAmount, f.won, f.hours]).toEqual(['net', '741.05', false, '5'])
    const r = validateForm(f)
    expect(r.ok && r.input.net).toBe(-741.05)
  })
})

describe('durationMinutes', () => {
  it('prefers timestamps minus breaks', () => {
    expect(
      durationMinutes({ start_at: '2026-01-01T20:00:00Z', end_at: '2026-01-02T01:30:00Z', break_min: 30, duration_min: 60 }),
    ).toBe(300)
    expect(durationMinutes({ start_at: null, end_at: null, break_min: 0, duration_min: 60 })).toBe(60)
  })
})
