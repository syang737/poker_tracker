import { useMemo, useState } from 'react'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import { Segmented } from '../components/ui'
import { inputClass, netClass } from '../components/styles'
import { useAuth } from '../lib/auth-context'
import { useData } from '../lib/data-context'
import { formatNet, plural } from '../lib/format'
import { supabase } from '../lib/supabase'
import { KIND_LABELS, type Venue, type VenueKind } from '../lib/types'

const card = 'rounded-2xl bg-slate-900'

function VenueEditor({ venue, others, onDone }: { venue: Venue; others: Venue[]; onDone: () => void }) {
  const { updateVenue, mergeVenue } = useData()
  const [name, setName] = useState(venue.name)
  const [kind, setKind] = useState<VenueKind>(venue.kind)
  const [online, setOnline] = useState(venue.is_online_default)
  const [archived, setArchived] = useState(venue.archived)
  const [mergeInto, setMergeInto] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await fn()
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setBusy(false)
    }
  }

  const save = () =>
    run(() => updateVenue(venue.id, { name, kind, is_online_default: online, archived }))

  const merge = () => {
    const target = others.find((o) => o.id === mergeInto)
    if (!target || !confirm(`Move all "${venue.name}" sessions to "${target.name}" and delete "${venue.name}"?`)) return
    return run(() => mergeVenue(venue.id, target.id))
  }

  return (
    <div className="space-y-3 px-4 pt-1 pb-4">
      <input value={name} onChange={(e) => setName(e.target.value)} className={inputClass} aria-label="Venue name" />
      <select value={kind} onChange={(e) => setKind(e.target.value as VenueKind)} className={inputClass} aria-label="Kind">
        {(Object.keys(KIND_LABELS) as VenueKind[]).map((k) => (
          <option key={k} value={k}>{KIND_LABELS[k]}</option>
        ))}
      </select>
      <Segmented
        value={online ? 'online' : 'live'}
        options={[{ value: 'live', label: 'Live by default' }, { value: 'online', label: 'Online by default' }]}
        onChange={(x) => setOnline(x === 'online')}
      />
      <label className="flex items-center gap-3 text-sm text-slate-300">
        <input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} className="size-5 accent-emerald-500" />
        Archived (hidden from quick add)
      </label>
      <button disabled={busy} onClick={() => void save()}
        className="w-full rounded-xl bg-emerald-500 py-2.5 font-semibold text-slate-950 disabled:opacity-60">
        Save venue
      </button>

      <div className="flex gap-2 pt-2">
        <select value={mergeInto} onChange={(e) => setMergeInto(e.target.value)} className={inputClass} aria-label="Merge into">
          <option value="">Merge into…</option>
          {others.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <button disabled={busy || !mergeInto} onClick={() => void merge()}
          className="rounded-xl border border-slate-700 px-4 font-medium text-amber-400 disabled:opacity-40">
          Merge
        </button>
      </div>
      {error && <p className="text-sm text-red-400">{error}</p>}
    </div>
  )
}

function VenuesSection() {
  const { venues, sessions } = useData()
  const [open, setOpen] = useState<string | null>(null)
  const stats = useMemo(() => {
    const m = new Map<string, { count: number; net: number }>()
    for (const s of sessions) {
      const x = m.get(s.venue_id) ?? { count: 0, net: 0 }
      x.count += 1
      x.net += s.net ?? 0
      m.set(s.venue_id, x)
    }
    return m
  }, [sessions])

  return (
    <section>
      <h2 className="mb-2 px-1 font-semibold">Venues</h2>
      <p className="mb-3 px-1 text-sm text-slate-400">Rename, set online defaults, archive, or merge duplicates.</p>
      <ul className={`${card} divide-y divide-slate-800`}>
        {venues.map((v) => {
          const st = stats.get(v.id) ?? { count: 0, net: 0 }
          return (
            <li key={v.id}>
              <button onClick={() => setOpen(open === v.id ? null : v.id)}
                className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-slate-800">
                <div className="min-w-0 flex-1">
                  <p className={`truncate font-medium ${v.archived ? 'text-slate-500' : ''}`}>{v.name}</p>
                  <p className="text-sm text-slate-400">
                    {KIND_LABELS[v.kind]}{v.is_online_default && v.kind !== 'online_site' ? ' · Online' : ''}{v.archived ? ' · Archived' : ''} · {plural(st.count, 'session')}
                  </p>
                </div>
                <span className={`text-sm font-semibold tabular-nums ${netClass(st.net)}`}>
                  {formatNet(Math.round(st.net * 100) / 100)}
                </span>
              </button>
              {open === v.id && (
                <VenueEditor venue={v} others={venues.filter((o) => o.id !== v.id)} onDone={() => setOpen(null)} />
              )}
            </li>
          )
        })}
        {venues.length === 0 && <li className="px-4 py-3 text-sm text-slate-500">No venues yet. Add one when logging a session.</li>}
      </ul>
    </section>
  )
}

function StakesSection() {
  const { sessions, renameStakes } = useData()
  const [editing, setEditing] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const stakes = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of sessions) if (s.stakes) m.set(s.stakes, (m.get(s.stakes) ?? 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [sessions])

  async function save(from: string) {
    try {
      await renameStakes(from, value)
      setEditing(null)
      setError('')
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  if (stakes.length === 0) return null
  return (
    <section>
      <h2 className="mb-2 px-1 font-semibold">Stakes</h2>
      <p className="mb-3 px-1 text-sm text-slate-400">Rename a label across all sessions, e.g. to merge “1/2 ” into “1/2”.</p>
      <ul className={`${card} divide-y divide-slate-800`}>
        {stakes.map(([label, count]) => (
          <li key={label} className="px-4 py-3">
            {editing === label ? (
              <div className="flex gap-2">
                <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} aria-label="New label" />
                <button onClick={() => void save(label)} className="rounded-xl bg-emerald-500 px-4 font-semibold text-slate-950">Save</button>
                <button onClick={() => setEditing(null)} className="px-2 text-slate-400">✕</button>
              </div>
            ) : (
              <button onClick={() => { setEditing(label); setValue(label) }} className="flex w-full justify-between text-left">
                <span className="font-medium">{label}</span>
                <span className="text-sm text-slate-400">{plural(count, 'session')}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
    </section>
  )
}

export default function Settings() {
  const { session } = useAuth()
  return (
    <div className="space-y-8">
      <PageHeader title="Settings" />
      <DataGate>
        <VenuesSection />
        <StakesSection />
      </DataGate>
      <section className={`${card} p-4`}>
        <p className="text-sm text-slate-400">Signed in as</p>
        <p className="mt-0.5 font-medium break-all">{session?.user.email}</p>
        <button onClick={() => supabase?.auth.signOut()}
          className="mt-4 w-full rounded-xl border border-slate-700 py-3 font-medium text-red-400 active:bg-slate-800">
          Sign out
        </button>
      </section>
    </div>
  )
}
