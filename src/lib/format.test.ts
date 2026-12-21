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
