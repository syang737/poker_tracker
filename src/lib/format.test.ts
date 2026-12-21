import { describe, expect, it } from 'vitest'
import { formatDuration, formatNet } from './format'

describe('formatNet', () => {
  it('signs wins and losses', () => {
    expect(formatNet(307.23)).toBe('+$307.23')
    expect(formatNet(-200)).toBe('-$200')
    expect(formatNet(0)).toBe('$0')
    expect(formatNet(23903.6)).toBe('+$23,903.60')
  })
})

describe('formatDuration', () => {
  it('formats hours and minutes', () => {
    expect(formatDuration(45)).toBe('45m')
    expect(formatDuration(120)).toBe('2h')
    expect(formatDuration(270)).toBe('4h 30m')
  })
})

describe('currency', () => {
  it('formats stakes with the currency symbol', async () => {
    const { formatStakes, setDefaultCurrency } = await import('./format')
    setDefaultCurrency('USD')
    expect(formatStakes('1/2')).toBe('$1/$2')
    expect(formatStakes('0.5/1/2')).toBe('$0.5/$1/$2')
    expect(formatStakes('2/5 + 5/5')).toBe('$2/$5 + $5/$5')
    expect(formatStakes(null)).toBe('')
    setDefaultCurrency('GBP')
    expect(formatStakes('1/2')).toBe('£1/£2')
    setDefaultCurrency('USD')
  })
  it('formats money in the display currency and falls back on bad codes', async () => {
    const { formatNet, setDefaultCurrency, defaultCurrency } = await import('./format')
    setDefaultCurrency('EUR')
    expect(formatNet(-200)).toBe('-€200')
    setDefaultCurrency('nope')
    expect(defaultCurrency()).toBe('USD')
  })
})

describe('per-session currency', () => {
  it('formats with an explicit currency and totals per currency', async () => {
    const { addTo, formatNet, formatStakes, formatTotals, totalsSign, setDefaultCurrency } = await import('./format')
    setDefaultCurrency('USD')
    expect(formatNet(-200, 'CNY')).toBe('-¥200')
    expect(formatStakes('10/10', 'CNY')).toBe('¥10/¥10')
    const t = {}
    addTo(t, 'CNY', -200); addTo(t, 'USD', 300); addTo(t, 'USD', 200.25)
    expect(formatTotals(t)).toBe('+$500.25 · -¥200')
    expect(totalsSign(t)).toBeNull()
    expect(totalsSign({ USD: 5 })).toBe(1)
    expect(formatTotals({})).toBe('$0')
  })
})
