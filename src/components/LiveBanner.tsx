import { Link, useLocation } from 'react-router'
import { useData } from '../lib/data-context'
import { formatStakes } from '../lib/format'
import { formatClock, playedSeconds } from '../lib/live'
import { useNow } from '../lib/useNow'

/** Persistent "session running" strip on every screen except the live page itself. */
export default function LiveBanner() {
  const { active, venues } = useData()
  const { pathname } = useLocation()
  const now = useNow(1000, !!active)
  if (!active || pathname === '/live') return null
  const venue = venues.find((v) => v.id === active.venue_id)?.name ?? 'Live session'
  return (
    <Link to="/live"
      className="mb-4 flex items-center gap-3 rounded border border-l-2 border-line border-l-accent bg-surface px-4 py-3 active:bg-stone">
      <span className={`size-2.5 shrink-0 rounded-full ${active.paused_at ? 'bg-muted' : 'bg-accent'}`} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {active.paused_at ? 'On break' : 'Live'} · {venue}{active.stakes ? ` ${formatStakes(active.stakes, active.currency)}` : ''}
      </span>
      <span className="text-sm font-medium text-ink">{formatClock(playedSeconds(active, now))}</span>
      <span className="text-muted">›</span>
    </Link>
  )
}
