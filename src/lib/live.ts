// Pure logic for live (in-progress) sessions. Everything is derived from stored timestamps,
// so the clock survives reloads, a locked phone, or switching devices.
import { bigBlindOf, todayLocal } from './parse'
import type { Session, SessionInput, SessionPatch } from './types'

type Timing = Pick<Session, 'start_at' | 'end_at' | 'break_min' | 'paused_at'>

const ms = (iso: string) => new Date(iso).getTime()

/** Seconds of break so far, including a break that's running now. */
export function breakSeconds(s: Timing, now: Date): number {
  const running = s.paused_at ? Math.max(0, (now.getTime() - ms(s.paused_at)) / 1000) : 0
  return s.break_min * 60 + running
}

/** Seconds actually played: wall-clock since start (or until end) minus breaks. */
export function playedSeconds(s: Timing, now: Date): number {
  if (!s.start_at) return 0
  const end = s.end_at ? ms(s.end_at) : now.getTime()
  return Math.max(0, Math.floor((end - ms(s.start_at)) / 1000 - breakSeconds(s, now)))
}

/** 0:07:05 / 12:00:00 */
export function formatClock(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const sec = t % 60
  return `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}

export interface StartValues {
  venueId: string
  isOnline: boolean
  format: Session['format']
  games: string[]
  stakes: string
  currency: string
  buyIn: number
}

export function startInput(v: StartValues, now: Date): SessionInput & { start_at: string } {
  const stakes = v.format === 'table_game' ? null : v.stakes.trim() || null
  return {
    status: 'active',
    date: todayLocal(now),
    start_at: now.toISOString(),
    venue_id: v.venueId,
    is_online: v.isOnline,
    format: v.format,
    games: v.games,
    stakes,
    big_blind: stakes ? bigBlindOf(stakes) : null,
    currency: v.currency,
    buy_in: v.buyIn,
    cash_out: null,
    net: null,
    duration_min: null,
    tags: [],
    notes: null,
  }
}

export function rebuyPatch(s: Session, amount: number): SessionPatch {
  return { buy_in: Math.round(((s.buy_in ?? 0) + amount) * 100) / 100 }
}

export function pausePatch(now: Date): SessionPatch {
  return { paused_at: now.toISOString() }
}

/** Fold the running break into break_min. */
export function resumePatch(s: Timing, now: Date): SessionPatch {
  return { paused_at: null, break_min: Math.round(breakSeconds(s, now) / 60) }
}

/**
 * Finish a live session. `endAt` defaults to now; pass an earlier time if you forgot to stop.
 * A running break ends at `endAt`.
 */
export function endPatch(s: Session, cashOut: number, endAt: Date): SessionPatch {
  const breakMin = Math.round(breakSeconds(s, endAt) / 60)
  const buyIn = s.buy_in ?? 0
  const played = playedSeconds({ ...s, end_at: endAt.toISOString(), paused_at: null, break_min: breakMin }, endAt)
  return {
    status: 'completed',
    end_at: endAt.toISOString(),
    paused_at: null,
    break_min: breakMin,
    buy_in: buyIn,
    cash_out: cashOut,
    net: Math.round((cashOut - buyIn) * 100) / 100,
    duration_min: Math.round(played / 60),
  }
}

/** For <input type="datetime-local">: local "YYYY-MM-DDTHH:MM". */
export function toLocalInput(iso: string | Date): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function fromLocalInput(value: string): Date | null {
  if (!value) return null
  const d = new Date(value) // datetime-local strings parse as local time
  return Number.isNaN(d.getTime()) ? null : d
}
