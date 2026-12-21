/** Lenient money parsing for hand-typed input: "$1,200.50", "-200", "+300". Null if blank or invalid. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/[$,\s]/g, '')
  if (s === '' || !/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return null
  return Math.round(Number(s) * 100) / 100
}

/** Hours as "4.5", "4:30", "4h30", "4h 30m", "90m". Returns minutes, or null if blank or invalid. */
export function parseDuration(input: string): number | null {
  const s = input.trim().toLowerCase()
  if (s === '') return null
  let m: RegExpMatchArray | null
  if ((m = s.match(/^(\d+):([0-5]?\d)$/))) return Number(m[1]) * 60 + Number(m[2])
  if ((m = s.match(/^(\d+)\s*h(?:\s*(\d+)\s*m?)?$/))) return Number(m[1]) * 60 + Number(m[2] ?? 0)
  if ((m = s.match(/^(\d+)\s*m$/))) return Number(m[1])
  if (/^(\d+\.?\d*|\.\d+)$/.test(s)) return Math.round(Number(s) * 60)
  return null
}

/** Big blind of a single stake label like "1/2", "0.5/1/2" (→ 1). Null for mixed ("1/2 + 2/5") or unparseable. */
export function bigBlindOf(stakes: string): number | null {
  const m = stakes.trim().match(/^\$?(\d*\.?\d+)\/\$?(\d*\.?\d+)(\/\$?\d*\.?\d+)*$/)
  return m ? Number(m[2]) : null
}

/** Today's date as YYYY-MM-DD in local time (not UTC, which would flip late-night sessions to tomorrow). */
export function todayLocal(now = new Date()): string {
  const y = now.getFullYear()
  const mo = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${mo}-${d}`
}
