import { addTo, type Totals } from './format'
import type { Format, Session, Venue } from './types'

/** Imported rows tagged this are monthly totals, not individual sessions. */
export const SUMMARY_TAG = 'monthly-summary'

/** Most recent completed session that isn't a monthly-summary row (used to prefill quick add). */
export function lastRealSession(sessions: Session[]): Session | undefined {
  return sessions.find((s) => s.status === 'completed' && !s.tags.includes(SUMMARY_TAG))
}

/** Non-archived venues, most recently played first, then never-played ones alphabetically. */
export function venuesByRecency(venues: Venue[], sessions: Session[]): Venue[] {
  const lastPlayed = new Map<string, string>()
  for (const s of sessions) {
    const prev = lastPlayed.get(s.venue_id)
    if (!prev || s.date > prev) lastPlayed.set(s.venue_id, s.date)
  }
  return venues
    .filter((v) => !v.archived)
    .sort((a, b) => {
      const la = lastPlayed.get(a.id) ?? ''
      const lb = lastPlayed.get(b.id) ?? ''
      return la === lb ? a.name.localeCompare(b.name) : lb.localeCompare(la)
    })
}

/** Distinct values, most recent first (sessions are assumed newest-first). */
function distinctRecent(values: (string | null)[], limit: number): string[] {
  const seen = new Set<string>()
  for (const v of values) {
    if (v && !seen.has(v)) seen.add(v)
    if (seen.size >= limit) break
  }
  return [...seen]
}

export function recentStakes(sessions: Session[], format: Format, currency?: string, limit = 8): string[] {
  const pool = sessions.filter((s) => s.format === format && (!currency || s.currency === currency))
  return distinctRecent(pool.map((s) => s.stakes), limit)
}

export function recentTags(sessions: Session[], limit = 12): string[] {
  return distinctRecent(sessions.flatMap((s) => s.tags).filter((t) => t !== SUMMARY_TAG), limit)
}

export function customGames(sessions: Session[], known: string[]): string[] {
  const k = new Set(known)
  return [...new Set(sessions.flatMap((s) => s.games))].filter((g) => !k.has(g)).sort()
}

export interface MonthGroup {
  key: string // YYYY-MM
  label: string // "November 2026"
  totals: Totals
  sessions: Session[]
}

const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' })

export function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number)
  return monthFmt.format(new Date(Date.UTC(y, m - 1, 1)))
}

/** Group newest-first sessions into months, preserving order. */
export function groupByMonth(sessions: Session[]): MonthGroup[] {
  const groups: MonthGroup[] = []
  for (const s of sessions) {
    const key = s.date.slice(0, 7)
    let g = groups[groups.length - 1]
    if (!g || g.key !== key) {
      g = { key, label: monthLabel(key), totals: {}, sessions: [] }
      groups.push(g)
    }
    g.sessions.push(s)
    addTo(g.totals, s.currency ?? 'USD', s.net ?? 0)
  }
  return groups
}

const dayFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })

/** "Sat, Nov 28" from YYYY-MM-DD, without timezone drift. */
export function dayLabel(date: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return dayFmt.format(new Date(Date.UTC(y, m - 1, d)))
}

export function matchesSearch(s: Session, venueName: string, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const hay = [venueName, s.stakes, s.notes, ...s.games, ...s.tags, s.date].join(' ').toLowerCase()
  return q.split(/\s+/).every((term) => hay.includes(term))
}

/** The first `limit` sessions across month groups (each keeps its full count and totals). */
export function limitGroups(groups: MonthGroup[], limit: number): (MonthGroup & { count: number })[] {
  const out: (MonthGroup & { count: number })[] = []
  let left = limit
  for (const g of groups) {
    if (left <= 0) break
    out.push({ ...g, count: g.sessions.length, sessions: g.sessions.slice(0, left) })
    left -= g.sessions.length
  }
  return out
}
