// Date math for the custom date / time pickers. Dates are local "YYYY-MM-DD" strings.

const p2 = (n: number) => String(n).padStart(2, '0')
export const isoOf = (y: number, m: number, d: number) => `${y}-${p2(m + 1)}-${p2(d)}` // m is 0-based

export function parseIso(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m: m - 1, d }
}

export function addDaysIso(iso: string, days: number): string {
  const { y, m, d } = parseIso(iso)
  const dt = new Date(y, m, d + days)
  return isoOf(dt.getFullYear(), dt.getMonth(), dt.getDate())
}

export interface Day {
  iso: string
  day: number
  inMonth: boolean
}

/** Weeks (Sunday first) covering the month, padded with neighbouring days. */
export function monthGrid(y: number, m: number): Day[][] {
  const first = new Date(y, m, 1)
  const start = new Date(y, m, 1 - first.getDay())
  const weeks: Day[][] = []
  const cur = new Date(start)
  do {
    const week: Day[] = []
    for (let i = 0; i < 7; i++) {
      week.push({ iso: isoOf(cur.getFullYear(), cur.getMonth(), cur.getDate()), day: cur.getDate(), inMonth: cur.getMonth() === m })
      cur.setDate(cur.getDate() + 1)
    }
    weeks.push(week)
  } while (cur.getMonth() === m)
  return weeks
}

export const shiftMonth = (y: number, m: number, by: number) => {
  const d = new Date(y, m + by, 1)
  return { y: d.getFullYear(), m: d.getMonth() }
}

const longFmt = new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
export const monthTitle = (y: number, m: number) =>
  new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(new Date(y, m, 1))

/** "Today" / "Yesterday" / "Sat, Dec 20, 2025". */
export function friendlyDate(iso: string, today: string): string {
  if (iso === today) return 'Today'
  if (iso === addDaysIso(today, -1)) return 'Yesterday'
  const { y, m, d } = parseIso(iso)
  return longFmt.format(new Date(y, m, d))
}

export const formatTime = (d: Date) => timeFmt.format(d)
