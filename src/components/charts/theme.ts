import { plural } from '../../lib/format'
import type { MonthPoint } from '../../lib/stats'

// Chart tokens for the dark card surface (slate-900). Win/loss colors were checked
// with the dataviz palette validator against #0f172a (CVD ΔE 20.7, contrast ≥ 3:1).
export const C = {
  surface: '#0f172a',
  win: '#338ced',
  loss: '#eb6263',
  line: '#338ced',
  grid: '#1e293b', // slate-800 hairline
  axis: '#475569', // slate-600 baseline / zero line
  ink2: '#94a3b8', // slate-400: ticks, secondary labels
  ink: '#e2e8f0',
}

export const signColor = (v: number) => (v >= 0 ? C.win : C.loss)

const dayFmt = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
const monthFmt = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' })
export const ms = (iso: string) => Date.parse(`${iso}T00:00:00Z`)
/** "Mar 4, 2025" */
export const dayLabelLong = (iso: string) => dayFmt.format(ms(iso))
/** "2025-03" -> "Mar 2025" */
export const monthShort = (key: string) => monthFmt.format(ms(`${key}-01`))

/** "12 sessions", "monthly total", "3 sessions + monthly total". */
export const monthCount = (m: MonthPoint) =>
  [m.sessions ? plural(m.sessions, 'session') : '', m.summaryRows ? 'monthly total' : ''].filter(Boolean).join(' + ') || 'no sessions'
