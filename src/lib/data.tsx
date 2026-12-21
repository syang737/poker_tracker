import type { SupabaseClient } from '@supabase/supabase-js'
import { friendlyError } from './errors'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { errorInfo, log } from './log'
import { bigBlindOf } from './parse'
import { DataContext, type DataState, type UserSettings, type VenuePatch } from './data-context'
import type { ImportRow } from './csvImport'
import { setDefaultCurrency } from './format'
import { supabase } from './supabase'
import type { Session, SessionInput, SessionPatch, Venue, VenueKind } from './types'

const PAGE = 1000 // Supabase's default max rows per request

async function fetchAllSessions(db: SupabaseClient): Promise<Session[]> {
  const all: Session[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await db
      .from('sessions')
      .select('*')
      .order('date', { ascending: false })
      .order('created_at', { ascending: false })
      .range(from, from + PAGE - 1)
    if (error) throw error
    all.push(...(data as Session[]))
    if (data.length < PAGE) return all
  }
}

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) {
    log('error', 'db.error', errorInfo(res.error))
    throw res.error // keep the Supabase error object (with .code) for friendlyError
  }
  return res.data
}

export function DataProvider({ children }: { children: ReactNode }) {
  const db = supabase!
  const [venues, setVenues] = useState<Venue[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [settings, setSettings] = useState<UserSettings>({ currency: 'USD' })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(async () => {
    try {
      const [v, s, st] = await Promise.all([
        db.from('venues').select('*').order('name').then(check),
        fetchAllSessions(db),
        db.from('user_settings').select('currency').maybeSingle().then(check),
      ])
      const next: UserSettings = { currency: (st as UserSettings | null)?.currency ?? 'USD' }
      setDefaultCurrency(next.currency) // before re-render, so formatters pick it up
      setSettings(next)
      setVenues(v as Venue[])
      setSessions(s)
      setError(null)
    } catch (e) {
      log('error', 'data.load_failed', errorInfo(e))
      setError(friendlyError(e))
    } finally {
      setLoading(false)
    }
  }, [db])

  useEffect(() => {
    // Initial load; refresh() only sets state once the network call resolves.
    // eslint-disable-next-line react/set-state-in-effect
    void refresh()
    // Re-sync when the app comes back to the foreground (e.g. a session started on another device).
    const onVisible = () => { if (document.visibilityState === 'visible') void refresh() }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const value = useMemo<DataState>(() => {
    const saveSession = async (input: SessionInput | (SessionInput & SessionPatch), id?: string) => {
      const q = id ? db.from('sessions').update(input).eq('id', id) : db.from('sessions').insert(input)
      const saved = check(await q.select().single()) as Session
      await refresh()
      return saved
    }
    const patchSession = async (id: string, patch: SessionPatch) => {
      const saved = check(await db.from('sessions').update(patch).eq('id', id).select().single()) as Session
      await refresh()
      return saved
    }
    const deleteSession = async (id: string) => {
      check(await db.from('sessions').delete().eq('id', id))
      await refresh()
    }
    const createVenue = async (name: string, kind: VenueKind, isOnline: boolean) => {
      const venue = check(
        await db.from('venues').insert({ name: name.trim(), kind, is_online_default: isOnline }).select().single(),
      ) as Venue
      await refresh()
      return venue
    }
    const updateVenue = async (id: string, patch: VenuePatch) => {
      const p = patch.name === undefined ? patch : { ...patch, name: patch.name.trim() }
      check(await db.from('venues').update(p).eq('id', id))
      await refresh()
    }
    const mergeVenue = async (fromId: string, intoId: string) => {
      check(await db.from('sessions').update({ venue_id: intoId }).eq('venue_id', fromId))
      check(await db.from('venues').delete().eq('id', fromId))
      await refresh()
    }
    const updateSettings = async (patch: Partial<UserSettings>) => {
      check(await db.from('user_settings').upsert({ ...settings, ...patch, updated_at: new Date().toISOString() }))
      await refresh()
    }
    const renameStakes = async (from: string, to: string, currency: string) => {
      check(await db.from('sessions').update({ stakes: to.trim() || null, big_blind: bigBlindOf(to) }).eq('stakes', from).eq('currency', currency))
      await refresh()
    }
    const importSessions = async (rows: { venueName: string; input: ImportRow }[]) => {
      const ids = new Map(venues.map((v) => [v.name.toLowerCase(), v.id]))
      const missing = new Map<string, { name: string; online: boolean }>()
      for (const r of rows) {
        const key = r.venueName.toLowerCase()
        if (!ids.has(key) && !missing.has(key)) missing.set(key, { name: r.venueName.trim(), online: r.input.is_online })
      }
      if (missing.size > 0) {
        const created = check(await db.from('venues').insert([...missing.values()].map((v) => ({
          name: v.name, kind: v.online ? 'online_site' : 'casino', is_online_default: v.online,
        }))).select('id,name')) as { id: string; name: string }[]
        for (const v of created) ids.set(v.name.toLowerCase(), v.id)
      }
      // One insert per 2000 rows; PostgREST runs each request in a single transaction.
      const payload = rows.map((r) => ({ ...r.input, venue_id: ids.get(r.venueName.toLowerCase())! }))
      let done = 0
      try {
        for (let i = 0; i < payload.length; i += 2000) {
          check(await db.from('sessions').insert(payload.slice(i, i + 2000)))
          done += Math.min(2000, payload.length - i)
        }
      } catch (e) {
        if (done > 0) throw new Error(`Imported ${done} of ${payload.length} rows, then failed: ${friendlyError(e)}`)
        throw e
      } finally {
        await refresh()
      }
      log('info', 'import.done', { rows: done, venues: missing.size })
      return done
    }
    return {
      importSessions,
      venues, sessions, settings, updateSettings, loading, error, refresh,
      active: sessions.find((s) => s.status === 'active') ?? null,
      saveSession, patchSession, deleteSession, createVenue, updateVenue, mergeVenue, renameStakes,
    }
  }, [db, venues, sessions, settings, loading, error, refresh])

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>
}
