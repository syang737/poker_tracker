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
      className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-800 bg-emerald-950/60 px-4 py-3 active:bg-emerald-900/60">
      <span className={`size-2.5 shrink-0 rounded-full ${active.paused_at ? 'bg-amber-400' : 'animate-pulse bg-emerald-400'}`} />
      <span className="min-w-0 flex-1 truncate text-sm font-medium">
        {active.paused_at ? 'On break' : 'Live'} · {venue}{active.stakes ? ` ${formatStakes(active.stakes, active.currency)}` : ''}
      </span>
      <span className="font-mono text-sm tabular-nums text-emerald-300">{formatClock(playedSeconds(active, now))}</span>
      <span className="text-emerald-400">›</span>
    </Link>
  )
}
