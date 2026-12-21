import { plural } from '../../lib/format'
import type { MonthPoint } from '../../lib/stats'

// Chart tokens for the washi card surface. Win/loss marks were checked with the dataviz
// palette validator against #faf8f5 (all checks pass; CVD ΔE 9.5). The sage mark is a
// step more saturated than the text sage, which reads gray as a fill.
export const C = {
  surface: '#faf8f5',
  win: '#2a8058',
  loss: '#d9381e',
  line: '#1c1b19', // the running total is drawn in sumi ink
  grid: '#eae5dc', // hairline, one step off the surface
  axis: '#b9b2a5', // baseline / zero line
  ink2: '#78736a', // ticks, secondary labels
  ink: '#1c1b19',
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
