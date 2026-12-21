import { describe, expect, it } from 'vitest'
import { bigBlindOf, parseDuration, parseMoney, todayLocal } from './parse'

describe('parseMoney', () => {
  it('accepts common formats', () => {
    expect(parseMoney('$1,200.50')).toBe(1200.5)
    expect(parseMoney('-200')).toBe(-200)
    expect(parseMoney('+300')).toBe(300)
    expect(parseMoney('.5')).toBe(0.5)
    expect(parseMoney('0')).toBe(0)
  })
  it('rejects blanks and junk', () => {
    expect(parseMoney('')).toBeNull()
    expect(parseMoney('  ')).toBeNull()
    expect(parseMoney('abc')).toBeNull()
    expect(parseMoney('1.2.3')).toBeNull()
  })
})

describe('parseDuration', () => {
  it('accepts decimal hours and h:mm', () => {
    expect(parseDuration('4.5')).toBe(270)
    expect(parseDuration('4:30')).toBe(270)
    expect(parseDuration('4h30')).toBe(270)
    expect(parseDuration('4h 30m')).toBe(270)
    expect(parseDuration('3h')).toBe(180)
    expect(parseDuration('90m')).toBe(90)
  })
  it('returns null for blank or invalid', () => {
    expect(parseDuration('')).toBeNull()
    expect(parseDuration('soon')).toBeNull()
    expect(parseDuration('4:75')).toBeNull()
  })
})

describe('bigBlindOf', () => {
  it('reads the second number of a single stake', () => {
    expect(bigBlindOf('1/2')).toBe(2)
    expect(bigBlindOf('0.5/1/2')).toBe(1)
    expect(bigBlindOf('.25/.5')).toBe(0.5)
  })
  it('returns null for mixed or free text', () => {
    expect(bigBlindOf('1/2 + 2/5')).toBeNull()
    expect(bigBlindOf('Mixed')).toBeNull()
  })
})

describe('todayLocal', () => {
  it('uses local date parts', () => {
    expect(todayLocal(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
})
