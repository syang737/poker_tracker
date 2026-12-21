// Turn anything thrown (Error, Supabase PostgrestError/AuthError plain objects, strings) into a
// short message a person can act on.

interface ErrorLike {
  message?: unknown
  code?: unknown
  details?: unknown
  hint?: unknown
}

function rawMessage(e: unknown): string {
  if (typeof e === 'string') return e
  if (e && typeof e === 'object') {
    const m = (e as ErrorLike).message
    if (typeof m === 'string' && m) return m
  }
  return ''
}

export function friendlyError(e: unknown): string {
  const msg = rawMessage(e)
  const code = e && typeof e === 'object' ? String((e as ErrorLike).code ?? '') : ''
  const lower = msg.toLowerCase()

  if (code === '42501' || lower.includes('permission denied'))
    return 'The database is missing permissions for the app. Run supabase/migrations/0003_grants.sql in the Supabase SQL Editor.'
  if (code === '42P01' || code === 'PGRST205' || /relation .* does not exist|could not find the table/.test(lower))
    return 'The database tables are missing. Run the files in supabase/migrations/ in the Supabase SQL Editor.'
  if (code === 'PGRST301' || code === 'PGRST303' || lower.includes('jwt expired'))
    return 'Your sign-in has expired. Sign out and sign back in.'
  if (code === '23505' && lower.includes('venues'))
    return 'A venue with that name already exists.'
  if (code === '23505' && lower.includes('one_active'))
    return 'You already have a live session running.'
  if (code === '23514')
    return `That value isn't allowed (${msg.match(/constraint "([^"]+)"/)?.[1] ?? 'check failed'}).`
  if (/failed to fetch|networkerror|load failed|network request failed/.test(lower))
    return "Can't reach the server. Check your connection and try again."

  return msg || 'Something went wrong. Please try again.'
}
