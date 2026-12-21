import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import { inputClass, netClass } from '../components/styles'
import { useData } from '../lib/data-context'
import { formatDuration, formatNet, formatStakes, formatTotals, plural, totalsSign } from '../lib/format'
import { gameLabel } from '../lib/games'
import { dayLabel, groupByMonth, limitGroups, matchesSearch } from '../lib/sessions'
import { durationMinutes } from '../lib/sessionForm'
import type { Session } from '../lib/types'

function SessionRow({ s, venueName, highlight }: { s: Session; venueName: string; highlight?: boolean }) {
  const minutes = durationMinutes(s)
  const meta = [
    s.format === 'table_game' ? s.games.join(', ') : [formatStakes(s.stakes, s.currency), gameLabel(s.games)].filter(Boolean).join(' '),
    s.format === 'tournament' ? 'Tourney' : null,
    minutes !== null ? formatDuration(minutes) : null,
    s.is_online ? 'Online' : null,
  ].filter(Boolean)

  return (
    <Link to={`/sessions/${s.id}`} className={`flex items-center gap-3 px-4 py-3 active:bg-stone ${highlight ? 'animate-highlight' : ''}`}>
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{venueName}</p>
        <p className="truncate text-sm text-muted">
          {dayLabel(s.date)} · {meta.join(' · ')}
        </p>
        {(s.tags.length > 0 || s.notes) && (
          <p className="truncate text-xs text-muted">
            {s.tags.map((t) => `#${t}`).join(' ')} {s.notes}
          </p>
        )}
      </div>
      <span className={`shrink-0 font-semibold tabular-nums ${netClass(s.net)}`}>
        {s.net === null ? '—' : formatNet(s.net, s.currency)}
      </span>
    </Link>
  )
}

function SessionList() {
  const { sessions, venues } = useData()
  const [query, setQuery] = useState('')
  const highlight = (useLocation().state as { highlight?: string } | null)?.highlight
  const venueName = useMemo(() => new Map(venues.map((v) => [v.id, v.name])), [venues])

  const groups = useMemo(() => {
    const filtered = sessions.filter(
      (s) => s.status === 'completed' && matchesSearch(s, venueName.get(s.venue_id) ?? '', query),
    )
    return groupByMonth(filtered)
  }, [sessions, venueName, query])

  // Paint the first screenful immediately and the rest a frame later, so the tab switch feels instant.
  const [limit, setLimit] = useState(60)
  useEffect(() => {
    const id = requestAnimationFrame(() => setLimit(Infinity))
    return () => cancelAnimationFrame(id)
  }, [])
  const shown = limitGroups(groups, limit)

  if (sessions.length === 0)
    return (
      <div className="py-16 text-center text-muted">
        <p>No sessions yet.</p>
        <Link to="/add" className="mt-3 inline-block text-sage">Log your first one</Link>
      </div>
    )

  return (
    <>
      <input
        type="search"
        value={query}
        placeholder="Search venue, stakes, notes, #tag…"
        onChange={(e) => setQuery(e.target.value)}
        className={`${inputClass} mb-4`}
      />
      {groups.length === 0 && <p className="py-8 text-center text-muted">No matches.</p>}
      <div className="space-y-5">
        {shown.map((g) => (
          <section key={g.key} className="[content-visibility:auto] [contain-intrinsic-size:auto_600px]">
            <header className="sticky top-0 z-10 flex items-baseline justify-between bg-canvas px-1 py-2">
              <h2 className="font-semibold">{g.label}</h2>
              <span className="text-sm text-muted">
                {g.count} · <span className={netClass(totalsSign(g.totals))}>{formatTotals(g.totals)}</span>
              </span>
            </header>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
              {g.sessions.map((s) => (
                <li key={s.id}>
                  <SessionRow s={s} venueName={venueName.get(s.venue_id) ?? 'Unknown venue'} highlight={s.id === highlight} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  )
}

export default function Sessions() {
  const { sessions } = useData()
  const done = sessions.filter((s) => s.status === 'completed').length
  return (
    <>
      <PageHeader title="Sessions" subtitle={done ? plural(done, 'session') : undefined} />
      <DataGate>
        <SessionList />
      </DataGate>
    </>
  )
}
