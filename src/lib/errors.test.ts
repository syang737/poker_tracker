import { describe, expect, it } from 'vitest'
import { friendlyError } from './errors'

describe('friendlyError', () => {
  it('reads message from plain Supabase error objects (no [object Object])', () => {
    expect(friendlyError({ message: 'boom', code: 'XX000' })).toBe('boom')
  })
  it('explains missing grants', () => {
    expect(friendlyError({ message: 'permission denied for table venues', code: '42501' })).toMatch(/0003_grants\.sql/)
  })
  it('explains missing tables', () => {
    expect(friendlyError({ message: 'relation "public.sessions" does not exist', code: '42P01' })).toMatch(/migrations/)
  })
  it('explains network failures from fetch in different browsers', () => {
    expect(friendlyError(new TypeError('Failed to fetch'))).toMatch(/connection/)
    expect(friendlyError(new TypeError('Load failed'))).toMatch(/connection/)
  })
  it('names duplicate venues', () => {
    expect(friendlyError({ code: '23505', message: 'duplicate key value violates unique constraint "venues_user_name_uq"' }))
      .toBe('A venue with that name already exists.')
  })
  it('falls back sensibly', () => {
    expect(friendlyError(new Error('plain'))).toBe('plain')
    expect(friendlyError('text')).toBe('text')
    expect(friendlyError({})).toBe('Something went wrong. Please try again.')
    expect(friendlyError(null)).toBe('Something went wrong. Please try again.')
  })
})
