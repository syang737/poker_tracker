import { plural } from '../../lib/format'
import type { MonthPoint } from '../../lib/stats'
import { useTheme } from '../../lib/theme'

// Chart tokens per theme. Win/loss marks were checked with the dataviz palette validator
// against each card surface: light #faf8f5 (CVD ΔE 9.5), dark #1f1d1a (CVD ΔE 10.9).
// The sage mark is a step more saturated than the text sage, which reads gray as a fill.
const LIGHT = {
  surface: '#faf8f5',
  win: '#2a8058',
  loss: '#d9381e',
  line: '#1c1b19', // the running total is drawn in ink
  grid: '#eae5dc', // hairline, one step off the surface
  axis: '#b9b2a5', // baseline / zero line
  ink2: '#78736a', // ticks, secondary labels
  ink: '#1c1b19',
}
const DARK: typeof LIGHT = {
  surface: '#1f1d1a',
  win: '#4aae7d',
  loss: '#d4402a',
  line: '#ece7dd',
  grid: '#2a2824',
  axis: '#5a554d',
  ink2: '#9a948a',
  ink: '#ece7dd',
}
export type ChartColors = typeof LIGHT

export const useChartColors = (): ChartColors => (useTheme() === 'dark' ? DARK : LIGHT)

export const signColor = (v: number, c: ChartColors) => (v >= 0 ? c.win : c.loss)
/** For HTML marks: follows the theme through CSS variables. */
export const signVar = (v: number) => (v >= 0 ? 'var(--color-win-mark)' : 'var(--color-loss-mark)')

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
