import { useState } from 'react'
import { formatDuration, formatNet, plural } from '../../lib/format'
import type { BreakdownRow } from '../../lib/stats'
import { netClass } from '../styles'
import { signColor } from './theme'

const SHOW = 8

/**
 * Ranked rows: name and figures as text, with a thin signed bar from a shared zero line.
 * Every value is printed, so the bars need no tooltip.
 */
export default function BreakdownList({ rows, currency }: { rows: BreakdownRow[]; currency: string }) {
  const [all, setAll] = useState(false)
  if (rows.length === 0) return null
  const lo = Math.min(0, ...rows.map((r) => r.net))
  const hi = Math.max(0, ...rows.map((r) => r.net))
  const span = hi - lo || 1
  const zero = (-lo / span) * 100
  const shown = all ? rows : rows.slice(0, SHOW)

  return (
    <div>
      <ul className="space-y-3">
        {shown.map((r) => {
          const w = (Math.abs(r.net) / span) * 100
          const pos = r.net >= 0
          const meta = [
            r.sessions ? plural(r.sessions, 'session') : null,
            r.rows > r.sessions ? `${plural(r.rows - r.sessions, 'monthly total')}` : null,
            r.minutes ? formatDuration(r.minutes) : null,
            r.perHour != null ? `${formatNet(r.perHour, currency)}/hr` : null,
          ].filter(Boolean)
          return (
            <li key={r.key}>
              <div className="flex items-baseline gap-3">
                <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.label}</span>
                <span className={`shrink-0 text-sm font-semibold tabular-nums ${netClass(r.net)}`}>{formatNet(r.net, currency)}</span>
              </div>
              <p className="truncate text-xs text-slate-500">{meta.join(' · ')}</p>
              <div className="relative mt-1.5 h-2" aria-hidden>
                {lo < 0 && <div className="absolute inset-y-[-2px] w-px bg-slate-600" style={{ left: `${zero}%` }} />}
                {w > 0 && (
                  <div
                    className="absolute inset-y-0"
                    style={{
                      left: pos ? `${zero}%` : `${zero - w}%`,
                      width: `max(${w}%, 2px)`,
                      background: signColor(r.net),
                      borderRadius: pos ? '0 4px 4px 0' : '4px 0 0 4px',
                    }}
                  />
                )}
              </div>
            </li>
          )
        })}
      </ul>
      {rows.length > SHOW && (
        <button type="button" onClick={() => setAll(!all)} className="mt-3 text-sm font-medium text-slate-400 active:text-slate-200">
          {all ? 'Show fewer' : `Show all ${rows.length}`}
        </button>
      )}
    </div>
  )
}
