// Money formatting. Each session has its own currency; the user's default currency
// (from user_settings) is used when none is given.

let currency = 'USD'
const cache = new Map<string, { whole: Intl.NumberFormat; cents: Intl.NumberFormat; symbol: string }>()

function fmt(code: string) {
  let f = cache.get(code)
  if (!f) {
    const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0 })
    const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, currencyDisplay: 'narrowSymbol', minimumFractionDigits: 2 })
    const symbol = whole.formatToParts(0).find((p) => p.type === 'currency')?.value ?? code
    f = { whole, cents, symbol }
    cache.set(code, f)
  }
  return f
}

export const SUPPORTED_CURRENCIES = ['USD', 'CAD', 'EUR', 'GBP', 'AUD', 'CNY', 'HKD', 'JPY', 'KRW', 'SGD', 'MXN', 'INR']

/** Picker options for currencies, keeping an unsupported current code selectable. */
export function currencyOptions(current?: string, codes = SUPPORTED_CURRENCIES): { value: string; label: string }[] {
  const list = current && !codes.includes(current) ? [current, ...codes] : codes
  return list.map((c) => ({ value: c, label: `${c} (${currencySymbol(c)})` }))
}

export function setDefaultCurrency(code: string): void {
  try {
    fmt(code)
    currency = code
  } catch {
    currency = 'USD' // unknown code: fall back rather than crash
  }
}

export const defaultCurrency = () => currency
export const currencySymbol = (code = currency) => fmt(code).symbol

/** Unsigned money: whole units when there are no cents, e.g. $200 / $23,903.60. */
export function formatMoney(value: number, code = currency): string {
  const f = fmt(code)
  return (Number.isInteger(value) ? f.whole : f.cents).format(value)
}

/** Signed money, e.g. +$307.23 / -$200 / $0. */
export function formatNet(value: number, code = currency): string {
  if (value === 0) return formatMoney(0, code)
  return (value > 0 ? '+' : '-') + formatMoney(Math.abs(value), code)
}

/** Net per currency, e.g. { USD: 500, CNY: -200 }. Amounts in different currencies are never added together. */
export type Totals = Record<string, number>

export function addTo(totals: Totals, code: string, amount: number): Totals {
  totals[code] = Math.round(((totals[code] ?? 0) + amount) * 100) / 100
  return totals
}

/** "+$500 · -¥200": default currency first, then the rest alphabetically. */
export function formatTotals(totals: Totals): string {
  const codes = Object.keys(totals).sort((a, b) => (a === currency ? -1 : b === currency ? 1 : a.localeCompare(b)))
  if (codes.length === 0) return formatNet(0)
  return codes.map((c) => formatNet(totals[c], c)).join(' · ')
}

/** Sign for colouring a multi-currency total: only clearly positive/negative if all agree. */
export function totalsSign(totals: Totals): number | null {
  const vals = Object.values(totals).filter((v) => v !== 0)
  if (vals.length === 0) return 0
  if (vals.every((v) => v > 0)) return 1
  if (vals.every((v) => v < 0)) return -1
  return null
}

/** "1/2" -> "$1/$2"; "2/5 + 5/5" -> "$2/$5 + $5/$5". Free text is left alone. */
export function formatStakes(stakes: string | null, code = currency): string {
  if (!stakes) return ''
  const sym = currencySymbol(code)
  return stakes.replace(/(^|[\s/+])(\d*\.?\d+)(?=$|[\s/+])/g, (_m, pre: string, num: string) => `${pre}${sym}${num}`)
}

/** Minutes → "4h 30m" / "45m". */
export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60)
  const m = Math.round(minutes % 60)
  if (h === 0) return `${m}m`
  return m === 0 ? `${h}h` : `${h}h ${m}m`
}

/** "1 session" / "3 sessions". */
export function plural(n: number, word: string): string {
  return `${n.toLocaleString('en-US')} ${word}${n === 1 ? '' : 's'}`
}
