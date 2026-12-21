import { useState } from 'react'
import { formatNet } from '../../lib/format'
import { barPath, formatAxisMoney, niceTicks } from '../../lib/scale'
import type { MonthPoint } from '../../lib/stats'
import { monthCount, monthShort, signColor, useChartColors } from './theme'
import Tooltip from './Tooltip'
import { useWidth } from './useWidth'

const H = 180
const AXIS = 22
const TOP = 8
const LEFT = 48
const RIGHT = 12
const monFmt = new Intl.DateTimeFormat('en-US', { month: 'narrow', timeZone: 'UTC' })

/** Signed monthly net columns; each column's full band is its hover/focus target. */
export default function MonthlyChart({ months, currency }: { months: MonthPoint[]; currency: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const C = useChartColors()
  const [active, setActive] = useState<number | null>(null)
  if (months.length === 0) return <div ref={ref} />

  const plotW = Math.max(0, width - LEFT - RIGHT)
  const band = plotW / months.length
  const barW = Math.max(1, Math.min(24, band - 2)) // 2px surface gap between touching bars
  const ticks = niceTicks(Math.min(0, ...months.map((m) => m.net)), Math.max(0, ...months.map((m) => m.net)))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo || 1)) * H
  const cx = (i: number) => LEFT + band * (i + 0.5)
  // Label each January with its year when there are many months; otherwise every month (thinned).
  const many = months.length > 14
  const every = many ? 1 : Math.max(1, Math.ceil(months.length / Math.max(1, Math.floor(plotW / 28))))
  const xLabel = (m: MonthPoint, i: number) => {
    const [yr, mo] = m.key.split('-')
    // First month gets its year only if the next January is far enough away not to collide.
    if (many) return mo === '01' || (i === 0 && (13 - +mo) * band >= 36) ? yr : null
    if (i % every) return null
    return mo === '01' || i === 0 ? `${monFmt.format(Date.UTC(+yr, +mo - 1, 1))} ’${yr.slice(2)}` : monFmt.format(Date.UTC(+yr, +mo - 1, 1))
  }
  const a = active == null ? null : months[active]

  return (
    <div ref={ref} className="relative" onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={TOP + H + AXIS + 4} role="img" aria-label="Net by month" className="touch-pan-y">
          {ticks.map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} stroke={C.grid} strokeWidth={1} />
              <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill={C.ink2} className="tabular-nums">
                {formatAxisMoney(v, currency)}
              </text>
            </g>
          ))}
          {months.map((m, i) => {
            const label = xLabel(m, i)
            return label && (
              <text key={m.key} x={many ? LEFT + band * i : cx(i)} y={TOP + H + 16} textAnchor={many ? 'start' : 'middle'} fontSize={11} fill={C.ink2}>
                {label}
              </text>
            )
          })}
          {months.map((m, i) => (
            <path
              key={m.key}
              d={barPath(cx(i) - barW / 2, barW, y(0), y(m.net))}
              fill={signColor(m.net, C)}
              opacity={active == null || active === i ? 1 : 0.55}
            />
          ))}
          <line x1={LEFT} x2={width - RIGHT} y1={y(0)} y2={y(0)} stroke={C.axis} strokeWidth={1} />
          {months.map((m, i) => (
            <rect
              key={m.key}
              x={LEFT + band * i}
              y={TOP}
              width={band}
              height={H}
              fill="transparent"
              tabIndex={0}
              aria-label={`${monthShort(m.key)}: ${formatNet(m.net, currency)}, ${monthCount(m)}`}
              className="outline-none"
              onPointerEnter={() => setActive(i)}
              onPointerDown={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          ))}
        </svg>
      )}
      {a && active != null && (
        <Tooltip x={cx(active)} width={width}>
          <p className="text-sm font-semibold text-ink tabular-nums">{formatNet(a.net, currency)}</p>
          <p className="text-muted">{monthShort(a.key)} · {monthCount(a)}</p>
        </Tooltip>
      )}
    </div>
  )
}
