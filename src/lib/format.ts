const whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 })
const cents = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 })

/** Unsigned money: whole dollars when there are no cents, e.g. $200 / $23,903.60. */
export function formatMoney(value: number): string {
  return (Number.isInteger(value) ? whole : cents).format(value)
}

/** Signed money, e.g. +$307.23 / -$200 / $0. */
export function formatNet(value: number): string {
  if (value === 0) return formatMoney(0)
  return (value > 0 ? '+' : '-') + formatMoney(Math.abs(value))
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
