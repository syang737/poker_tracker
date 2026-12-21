import { describe, expect, it } from 'vitest'
import { barPath, formatAxisMoney, niceTicks } from './scale'

describe('niceTicks', () => {
  it('produces clean steps that cover the range', () => {
    expect(niceTicks(0, 23903)).toEqual([0, 5000, 10000, 15000, 20000, 25000])
    expect(niceTicks(-1200, 3100)).toEqual([-2000, -1000, 0, 1000, 2000, 3000, 4000])
    expect(niceTicks(-300, -100)).toEqual([-300, -250, -200, -150, -100])
  })
  it('handles flat data', () => {
    expect(niceTicks(0, 0)).toEqual([0])
    expect(niceTicks(50, 50)).toEqual([0, 10, 20, 30, 40, 50])
  })
})

describe('formatAxisMoney', () => {
  it('is full under 10K and compact above', () => {
    expect(formatAxisMoney(1500, 'USD')).toBe('$1,500')
    expect(formatAxisMoney(-25000, 'USD')).toBe('-$25K')
    expect(formatAxisMoney(12500, 'USD')).toBe('$12.5K')
  })
})

describe('barPath', () => {
  it('is empty for zero height and rounds the data end', () => {
    expect(barPath(0, 10, 50, 50)).toBe('')
    expect(barPath(0, 10, 50, 20)).toContain('Q0,20')
  })
})
