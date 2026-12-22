// Dashboard statistics: pure functions over sessions. One currency at a time —
// amounts in different currencies are never added together.
import { gameBucket } from './games'
import { SUMMARY_TAG } from './sessions'
import type { Format, Session, Venue } from './types'

export type RangeKey = 'all' | '30d' | '90d' | '12m' | `y${number}`
export type OnlineFilter = 'all' | 'live' | 'online'
export type FormatFilter = 'poker' | Format

export interface Filters {
  range: RangeKey
  currency: string
  online: OnlineFilter
  format: FormatFilter
  venueId: string // '' = any
  game: string // gameBucket value, '' = any
  stakes: string
  tag: string
}

export const DEFAULT_FILTERS: Omit<Filters, 'currency'> = {
  range: 'all', online: 'all', format: 'poker', venueId: '', game: '', stakes: '', tag: '',
}

const round2 = (n: number) => Math.round(n * 100) / 100

export const isSummary = (s: Session) => s.tags.includes(SUMMARY_TAG)

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

/** Inclusive [from, to] dates for a range; null bounds are open. */
export function rangeBounds(range: RangeKey, today: string): [string | null, string | null] {
  if (range === 'all') return [null, null]
  if (range === '30d') return [addDays(today, -29), today]
  if (range === '90d') return [addDays(today, -89), today]
  if (range === '12m') return [addDays(today, -364), today]
  const y = range.slice(1)
  return [`${y}-01-01`, `${y}-12-31`]
}

/** Range presets: rolling windows, then each calendar year with data, newest first. */
export function rangeOptions(sessions: Session[]): { value: RangeKey; label: string }[] {
  const years = [...new Set(sessions.map((s) => s.date.slice(0, 4)))].sort().reverse()
  return [
    { value: 'all', label: 'All time' },
    { value: '30d', label: 'Last 30 days' },
    { value: '90d', label: 'Last 90 days' },
    { value: '12m', label: 'Last 12 months' },
    ...years.map((y) => ({ value: `y${y}` as RangeKey, label: y })),
  ]
}

/** Currencies with completed sessions, most used first. */
export function currenciesUsed(sessions: Session[]): string[] {
  const counts = new Map<string, number>()
  for (const s of sessions) if (s.status === 'completed') counts.set(s.currency, (counts.get(s.currency) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([c]) => c)
}

export function applyFilters(sessions: Session[], f: Filters, today: string): Session[] {
  const [from, to] = rangeBounds(f.range, today)
  return sessions.filter((s) =>
    s.status === 'completed' && s.net != null &&
    s.currency === f.currency &&
    (from == null || s.date >= from) && (to == null || s.date <= to) &&
    (f.online === 'all' || s.is_online === (f.online === 'online')) &&
    (f.format === 'poker' ? s.format !== 'table_game' : s.format === f.format) &&
    (!f.venueId || s.venue_id === f.venueId) &&
    (!f.game || gameBucket(s.games) === f.game) &&
    (!f.stakes || s.stakes === f.stakes) &&
    (!f.tag || s.tags.includes(f.tag)))
}

export interface Kpis {
  net: number
  sessions: number // individual sessions (monthly-summary rows excluded)
  summaryRows: number
  wins: number
  winRate: number | null
  avg: number | null
  stdDev: number | null
  minutes: number // played time of sessions with a length
  timedSessions: number
  perHour: number | null // net of timed sessions / their hours
}

/**
 * Net includes monthly-summary rows (it's real money); per-session stats don't,
 * because a month's total isn't one session.
 */
export function kpis(rows: Session[]): Kpis {
  let net = 0
  let summaryRows = 0
  const nets: number[] = []
  let minutes = 0
  let timedNet = 0
  let timedSessions = 0
  for (const s of rows) {
    const n = s.net ?? 0
    net += n
    if (isSummary(s)) { summaryRows++; continue }
    nets.push(n)
    if (s.duration_min && s.duration_min > 0) {
      minutes += s.duration_min
      timedNet += n
      timedSessions++
    }
  }
  const count = nets.length
  const wins = nets.filter((n) => n > 0).length
  const mean = count ? nets.reduce((a, b) => a + b, 0) / count : null
  const stdDev = count > 1 && mean != null
    ? Math.sqrt(nets.reduce((a, n) => a + (n - mean) ** 2, 0) / (count - 1))
    : null
  return {
    net: round2(net),
    sessions: count,
    summaryRows,
    wins,
    winRate: count ? wins / count : null,
    avg: mean == null ? null : round2(mean),
    stdDev: stdDev == null ? null : round2(stdDev),
    minutes,
    timedSessions,
    perHour: minutes > 0 ? round2(timedNet / (minutes / 60)) : null,
  }
}

export interface CumPoint {
  date: string
  net: number // that day's net
  cum: number // running total after that day
}

/** Running total, one point per day played, oldest first. */
export function cumulative(rows: Session[]): CumPoint[] {
  const byDay = new Map<string, number>()
  for (const s of rows) byDay.set(s.date, (byDay.get(s.date) ?? 0) + (s.net ?? 0))
  let cum = 0
  return [...byDay.keys()].sort().map((date) => {
    const net = round2(byDay.get(date)!)
    cum = round2(cum + net)
    return { date, net, cum }
  })
}

/** Index of the highest and lowest running total (first occurrence). */
export function extremes(points: CumPoint[]): { peak: number; trough: number } | null {
  if (points.length === 0) return null
  let peak = 0
  let trough = 0
  points.forEach((p, i) => {
    if (p.cum > points[peak].cum) peak = i
    if (p.cum < points[trough].cum) trough = i
  })
  return { peak, trough }
}

/** Largest peak-to-later-trough drop of the running total (0 if it never fell). */
export function maxDrawdown(points: CumPoint[]): number {
  let high = 0 // starting bankroll baseline counts as a high
  let worst = 0
  for (const p of points) {
    high = Math.max(high, p.cum)
    worst = Math.max(worst, high - p.cum)
  }
  return round2(worst)
}

export interface MonthPoint {
  key: string // YYYY-MM
  net: number
  sessions: number // individual sessions
  summaryRows: number // imported monthly totals
}

/** Monthly net, oldest first, with empty months between the first and last filled in as 0. */
export function monthly(rows: Session[]): MonthPoint[] {
  const map = new Map<string, MonthPoint>()
  for (const s of rows) {
    const key = s.date.slice(0, 7)
    const m = map.get(key) ?? { key, net: 0, sessions: 0, summaryRows: 0 }
    m.net = round2(m.net + (s.net ?? 0))
    if (isSummary(s)) m.summaryRows++
    else m.sessions++
    map.set(key, m)
  }
  const keys = [...map.keys()].sort()
  if (keys.length === 0) return []
  const out: MonthPoint[] = []
  let [y, m] = keys[0].split('-').map(Number)
  const last = keys[keys.length - 1]
  for (;;) {
    const key = `${y}-${String(m).padStart(2, '0')}`
    out.push(map.get(key) ?? { key, net: 0, sessions: 0, summaryRows: 0 })
    if (key >= last) break
    m++
    if (m > 12) { m = 1; y++ }
  }
  return out
}

export type Dimension = 'venue' | 'game' | 'stakes' | 'online'

export interface BreakdownRow {
  key: string
  label: string
  net: number
  sessions: number // individual sessions
  rows: number // incl. summary rows
  minutes: number
  avg: number | null // per individual session
  perHour: number | null
}

/** Net per venue / game / stakes / live-vs-online, best first. */
export function breakdown(rows: Session[], dim: Dimension, venues: Venue[]): BreakdownRow[] {
  const venueName = new Map(venues.map((v) => [v.id, v.name]))
  const acc = new Map<string, BreakdownRow & { timedNet: number; sessionNet: number }>()
  for (const s of rows) {
    let key: string
    let label: string
    if (dim === 'venue') { key = s.venue_id; label = venueName.get(s.venue_id) ?? 'Unknown venue' }
    else if (dim === 'game') { key = label = gameBucket(s.games) }
    else if (dim === 'stakes') { key = s.stakes ?? ''; label = s.stakes ?? 'No stakes' }
    else { key = s.is_online ? 'online' : 'live'; label = s.is_online ? 'Online' : 'Live' }
    const r = acc.get(key) ?? { key, label, net: 0, sessions: 0, rows: 0, minutes: 0, avg: null, perHour: null, timedNet: 0, sessionNet: 0 }
    const n = s.net ?? 0
    r.net = round2(r.net + n)
    r.rows++
    if (!isSummary(s)) {
      r.sessions++
      r.sessionNet += n
      if (s.duration_min && s.duration_min > 0) { r.minutes += s.duration_min; r.timedNet += n }
    }
    acc.set(key, r)
  }
  return [...acc.values()]
    .map(({ timedNet, sessionNet, ...r }) => ({
      ...r,
      avg: r.sessions ? round2(sessionNet / r.sessions) : null,
      perHour: r.minutes > 0 ? round2(timedNet / (r.minutes / 60)) : null,
    }))
    .sort((a, b) => b.net - a.net || a.label.localeCompare(b.label))
}

export interface Choice {
  value: string
  label: string
  net: number
}

/** Sum net per key, then order by absolute net (biggest swings first), ties by label. */
function byAbsNet(entries: Iterable<[string, string, number]>): Choice[] {
  const m = new Map<string, Choice>()
  for (const [value, label, net] of entries) {
    const c = m.get(value) ?? { value, label, net: 0 }
    c.net = round2(c.net + net)
    m.set(value, c)
  }
  return [...m.values()].sort((a, b) => Math.abs(b.net) - Math.abs(a.net) || a.label.localeCompare(b.label))
}

/** Filter choices that exist within the given sessions, biggest |net| first. */
export function filterChoices(sessions: Session[], venues: Venue[]) {
  const name = new Map(venues.map((v) => [v.id, v.name]))
  const n = (s: Session) => s.net ?? 0
  return {
    venues: byAbsNet(sessions.map((s) => [s.venue_id, name.get(s.venue_id) ?? 'Unknown venue', n(s)])),
    games: byAbsNet(sessions.map((s) => { const g = gameBucket(s.games); return [g, g, n(s)] })),
    stakes: byAbsNet(sessions.filter((s) => s.stakes).map((s) => [s.stakes!, s.stakes!, n(s)])),
    tags: byAbsNet(sessions.flatMap((s) => s.tags.map((t): [string, string, number] => [t, `#${t}`, n(s)]))),
  }
}

// ---- Insights ----------------------------------------------------------------

export type Metric = 'net' | 'avg' | 'perHour'

/**
 * Rows with at least `minSessions` individual sessions (and a value for the metric), best first.
 * `hidden` counts the groups left out, so the UI can say so.
 */
/**
 * Groups ranked by metric, among those with at least `minSessions`.
 * If none qualify, falls back to every group that has the metric (`fallback: true`)
 * so small accounts still see something; `hidden` counts groups left out.
 */
export function rankings(rows: BreakdownRow[], metric: Metric, minSessions: number): { ranked: BreakdownRow[]; hidden: number; fallback: boolean } {
  const sort = (list: BreakdownRow[]) => list.sort((a, b) => b[metric]! - a[metric]! || b.sessions - a.sessions)
  const withMetric = rows.filter((r) => r[metric] != null)
  const qualified = withMetric.filter((r) => r.sessions >= minSessions)
  const fallback = qualified.length === 0 && withMetric.length > 0
  const ranked = sort(fallback ? withMetric : qualified)
  return { ranked, hidden: rows.length - ranked.length, fallback }
}

/** Chronological order: date, then start time, then when it was logged. */
function chrono(a: Session, b: Session): number {
  return a.date.localeCompare(b.date) || (a.start_at ?? '').localeCompare(b.start_at ?? '') || (a.created_at ?? '').localeCompare(b.created_at ?? '')
}

/** Biggest wins (dir 1) or losses (dir -1), individual sessions only. */
export function topSessions(rows: Session[], n: number, dir: 1 | -1): Session[] {
  return rows
    .filter((s) => !isSummary(s) && (s.net ?? 0) * dir > 0)
    .sort((a, b) => ((b.net ?? 0) - (a.net ?? 0)) * dir || chrono(a, b))
    .slice(0, n)
}

/** Best (dir 1) or worst (dir -1) months that had play. */
export function topMonths(months: MonthPoint[], n: number, dir: 1 | -1): MonthPoint[] {
  return months
    .filter((m) => (m.sessions || m.summaryRows) && m.net * dir > 0)
    .sort((a, b) => (b.net - a.net) * dir || a.key.localeCompare(b.key))
    .slice(0, n)
}

export interface Streak {
  length: number
  net: number
  from: string
  to: string
}

export interface Streaks {
  longestWin: Streak | null
  longestLoss: Streak | null
  /** Run at the end of the period: sign 1 = winning, -1 = losing. */
  current: (Streak & { sign: 1 | -1 }) | null
}

/** Consecutive winning / losing sessions. A break-even session ends either streak. */
export function streaks(rows: Session[]): Streaks {
  const list = rows.filter((s) => !isSummary(s)).sort(chrono)
  let longestWin: Streak | null = null
  let longestLoss: Streak | null = null
  let run = null as (Streak & { sign: 1 | -1 }) | null
  for (const s of list) {
    const n = s.net ?? 0
    const sign = n > 0 ? 1 : n < 0 ? -1 : 0
    if (sign === 0) { run = null; continue }
    if (run && run.sign === sign) run = { ...run, length: run.length + 1, net: round2(run.net + n), to: s.date }
    else run = { sign, length: 1, net: n, from: s.date, to: s.date }
    const { sign: _sign, ...streak } = run
    if (sign === 1 && (!longestWin || run.length > longestWin.length)) longestWin = streak
    if (sign === -1 && (!longestLoss || run.length > longestLoss.length)) longestLoss = streak
  }
  return { longestWin, longestLoss, current: run }
}
