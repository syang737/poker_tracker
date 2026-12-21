import type { StartValues } from './live'
import { defaultCurrency } from './format'
import { bigBlindOf, parseDuration, parseMoney, todayLocal } from './parse'
import type { Format, Session, SessionInput, Venue } from './types'

export type ResultMode = 'net' | 'inout'

export interface SessionFormValues {
  date: string
  venueId: string
  isOnline: boolean
  format: Format
  games: string[]
  stakes: string
  currency: string
  resultMode: ResultMode
  /** Unsigned amount; sign comes from `won`. (iOS decimal keypads have no minus key.) */
  netAmount: string
  won: boolean
  buyIn: string
  cashOut: string
  hours: string
  tags: string[]
  notes: string
}

export type FormErrors = Partial<Record<keyof SessionFormValues, string>>

export function emptyForm(): SessionFormValues {
  return {
    date: todayLocal(),
    venueId: '',
    isOnline: false,
    format: 'cash',
    games: ['NLH'],
    stakes: '',
    currency: defaultCurrency(),
    resultMode: 'inout',
    netAmount: '',
    won: true,
    buyIn: '',
    cashOut: '',
    hours: '',
    tags: [],
    notes: '',
  }
}

/** New-session defaults: today, plus where/what you played last time. Amounts start blank. */
export function defaultsFromLast(last: Session | undefined, venues: Venue[]): SessionFormValues {
  const base = emptyForm()
  if (!last) return base
  const venue = venues.find((v) => v.id === last.venue_id && !v.archived)
  if (!venue) return base
  return {
    ...base,
    venueId: venue.id,
    isOnline: last.is_online,
    format: last.format,
    games: last.games,
    stakes: last.stakes ?? '',
  }
}

const money = (n: number | null) => (n === null ? '' : String(n))

export function formFromSession(s: Session): SessionFormValues {
  const hasInOut = s.buy_in !== null && s.cash_out !== null
  const minutes = durationMinutes(s)
  return {
    date: s.date,
    venueId: s.venue_id,
    isOnline: s.is_online,
    format: s.format,
    games: s.games,
    stakes: s.stakes ?? '',
    currency: s.currency ?? 'USD',
    resultMode: hasInOut ? 'inout' : 'net',
    netAmount: s.net === null ? '' : String(Math.abs(s.net)),
    won: (s.net ?? 0) >= 0,
    buyIn: money(s.buy_in),
    cashOut: money(s.cash_out),
    hours: minutes === null ? '' : String(Math.round((minutes / 60) * 100) / 100),
    tags: s.tags,
    notes: s.notes ?? '',
  }
}

/** Played minutes: timestamps minus breaks if present, else the manual duration. */
export function durationMinutes(s: Pick<Session, 'start_at' | 'end_at' | 'break_min' | 'duration_min'>): number | null {
  if (s.start_at && s.end_at) {
    const ms = new Date(s.end_at).getTime() - new Date(s.start_at).getTime()
    return Math.max(0, Math.round(ms / 60000) - (s.break_min ?? 0))
  }
  return s.duration_min
}

/** Net implied by the form, or null if not yet determinable. Used for the live preview too. */
export function formNet(v: SessionFormValues): number | null {
  if (v.resultMode === 'net') {
    const amt = parseMoney(v.netAmount)
    if (amt === null) return null
    return v.won ? Math.abs(amt) : -Math.abs(amt)
  }
  const inn = parseMoney(v.buyIn)
  const out = parseMoney(v.cashOut)
  if (inn === null || out === null) return null
  return Math.round((out - inn) * 100) / 100
}

export function validateForm(
  v: SessionFormValues,
): { ok: true; input: SessionInput } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {}

  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) errors.date = 'Pick a date'
  if (!v.venueId) errors.venueId = 'Pick a venue'
  if (v.games.length === 0) errors.games = 'Pick at least one game'

  let buyIn: number | null = null
  let cashOut: number | null = null
  if (v.resultMode === 'inout') {
    buyIn = parseMoney(v.buyIn)
    cashOut = parseMoney(v.cashOut)
    if (buyIn === null || buyIn < 0) errors.buyIn = 'Enter a buy-in'
    if (cashOut === null || cashOut < 0) errors.cashOut = 'Enter a cash-out (0 if busted)'
  } else if (parseMoney(v.netAmount) === null) {
    errors.netAmount = 'Enter the result'
  }

  const durationMin = parseDuration(v.hours)
  if (v.hours.trim() !== '' && durationMin === null) errors.hours = 'Use hours like 4.5 or 4:30'

  if (Object.keys(errors).length > 0) return { ok: false, errors }

  const stakes = v.format === 'table_game' ? null : v.stakes.trim() || null
  return {
    ok: true,
    input: {
      status: 'completed',
      date: v.date,
      venue_id: v.venueId,
      is_online: v.isOnline,
      format: v.format,
      games: v.games,
      stakes,
      big_blind: stakes ? bigBlindOf(stakes) : null,
      currency: v.currency,
      buy_in: buyIn,
      cash_out: cashOut,
      net: formNet(v),
      duration_min: durationMin,
      tags: v.tags,
      notes: v.notes.trim() || null,
    },
  }
}

/** Validation for starting a live session: venue, game and buy-in only. */
export function validateStart(
  v: SessionFormValues,
): { ok: true; values: StartValues } | { ok: false; errors: FormErrors } {
  const errors: FormErrors = {}
  if (!v.venueId) errors.venueId = 'Pick a venue'
  if (v.games.length === 0) errors.games = 'Pick at least one game'
  const buyIn = parseMoney(v.buyIn)
  if (buyIn === null || buyIn < 0) errors.buyIn = 'Enter your buy-in'
  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    values: { venueId: v.venueId, isOnline: v.isOnline, format: v.format, games: v.games, stakes: v.stakes, currency: v.currency, buyIn: buyIn! },
  }
}
