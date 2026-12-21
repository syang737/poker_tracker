import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import DataGate from '../../components/DataGate'
import PageHeader from '../../components/PageHeader'
import { Segmented } from '../../components/ui'
import { inputClass, netClass } from '../../components/styles'
import { useData } from '../../lib/data-context'
import { friendlyError } from '../../lib/errors'
import { addTo, formatStakes, formatTotals, plural, totalsSign, type Totals } from '../../lib/format'
import { KIND_LABELS, type Venue, type VenueKind } from '../../lib/types'

const card = 'rounded-2xl bg-slate-900'

export function BackLink() {
  return <Link to="/settings" className="mb-2 inline-block text-sm text-emerald-400">‹ Settings</Link>
}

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
      setError(friendlyError(e))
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

function VenuesList() {
  const { venues, sessions } = useData()
  const [open, setOpen] = useState<string | null>(null)
  const stats = useMemo(() => {
    const m = new Map<string, { count: number; totals: Totals }>()
    for (const s of sessions) {
      const x = m.get(s.venue_id) ?? { count: 0, totals: {} }
      x.count += 1
      addTo(x.totals, s.currency, s.net ?? 0)
      m.set(s.venue_id, x)
    }
    return m
  }, [sessions])

  return (
    <section>
      <BackLink />
      <PageHeader title="My venues" />
      <p className="mb-3 px-1 text-sm text-slate-400">Rename, set online defaults, archive, or merge duplicates.</p>
      <ul className={`${card} divide-y divide-slate-800`}>
        {venues.map((v) => {
          const st = stats.get(v.id) ?? { count: 0, totals: {} }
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
                <span className={`text-right text-sm font-semibold tabular-nums ${netClass(totalsSign(st.totals))}`}>
                  {formatTotals(st.totals)}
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

function StakesList() {
  const { sessions, renameStakes } = useData()
  const [editing, setEditing] = useState<string | null>(null)
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const stakes = useMemo(() => {
    // Keyed by currency + label: "1/2" in USD and in CAD are different stakes.
    const m = new Map<string, { label: string; currency: string; count: number }>()
    for (const s of sessions) {
      if (!s.stakes) continue
      const key = `${s.currency}|${s.stakes}`
      const x = m.get(key) ?? { label: s.stakes, currency: s.currency, count: 0 }
      x.count += 1
      m.set(key, x)
    }
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count)
  }, [sessions])

  async function save(from: string, currency: string) {
    try {
      await renameStakes(from, value, currency)
      setEditing(null)
      setError('')
    } catch (e) {
      setError(friendlyError(e))
    }
  }

  return (
    <section>
      <BackLink />
      <PageHeader title="My stakes" />
      {stakes.length === 0 && <p className="text-sm text-slate-500">No stakes yet. They appear here once you log sessions.</p>}
      <p className="mb-3 px-1 text-sm text-slate-400">Rename a label across all sessions, e.g. to merge “1/2 ” into “1/2”.</p>
      <ul className={`${card} divide-y divide-slate-800`}>
        {stakes.map(([key, { label, currency, count }]) => (
          <li key={key} className="px-4 py-3">
            {editing === key ? (
              <div className="flex gap-2">
                <input autoFocus value={value} onChange={(e) => setValue(e.target.value)} className={inputClass} aria-label="New label" />
                <button onClick={() => void save(label, currency)} className="rounded-xl bg-emerald-500 px-4 font-semibold text-slate-950">Save</button>
                <button onClick={() => setEditing(null)} className="px-2 text-slate-400">✕</button>
              </div>
            ) : (
              <button onClick={() => { setEditing(key); setValue(label) }} className="flex w-full justify-between text-left">
                <span className="font-medium">{formatStakes(label, currency)} <span className="text-xs text-slate-500">{currency}</span></span>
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


export function VenuesPage() {
  return <DataGate><VenuesList /></DataGate>
}

export function StakesPage() {
  return <DataGate><StakesList /></DataGate>
}
