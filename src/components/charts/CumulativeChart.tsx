import { useState, type KeyboardEvent, type PointerEvent } from 'react'
import { formatNet } from '../../lib/format'
import { formatAxisMoney, niceTicks } from '../../lib/scale'
import type { CumPoint } from '../../lib/stats'
import { extremes } from '../../lib/stats'
import { dayLabelLong, ms, useChartColors } from './theme'
import Tooltip from './Tooltip'
import { useWidth } from './useWidth'

const H = 200 // plot height
const AXIS = 22 // x-axis label band (inside the SVG, so nothing clips)
const TOP = 22 // room for the peak label
const LEFT = 48
const RIGHT = 12

const monFmt = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

/** X ticks: Jan 1 of each year for long spans, otherwise month starts (thinned to fit). */
function timeTicks(t0: number, t1: number, maxTicks: number): { t: number; label: string }[] {
  const d0 = new Date(t0)
  const spanDays = (t1 - t0) / 86400000
  const out: { t: number; label: string }[] = []
  if (spanDays > 540) {
    for (let y = d0.getUTCFullYear() + (d0.getUTCMonth() > 0 || d0.getUTCDate() > 1 ? 1 : 0); ; y++) {
      const t = Date.UTC(y, 0, 1)
      if (t > t1) break
      out.push({ t, label: String(y) })
    }
  } else {
    const months = Math.max(1, Math.ceil(spanDays / 30 / maxTicks))
    let y = d0.getUTCFullYear()
    let m = d0.getUTCMonth() + (d0.getUTCDate() > 1 ? 1 : 0)
    for (;;) {
      const t = Date.UTC(y, m, 1)
      if (t > t1) break
      const d = new Date(t)
      out.push({ t, label: d.getUTCMonth() === 0 ? String(d.getUTCFullYear()) : monFmt.format(t) })
      m += months
    }
  }
  return out
}

export default function CumulativeChart({ points, currency }: { points: CumPoint[]; currency: string }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const C = useChartColors()
  const [active, setActive] = useState<number | null>(null)
  if (points.length === 0) return <div ref={ref} />

  const plotW = Math.max(0, width - LEFT - RIGHT)
  // Start the line at zero the day before the first session, so a single point still draws.
  const first = ms(points[0].date)
  const t0 = first - 86400000
  const t1 = Math.max(ms(points[points.length - 1].date), first)
  const vals = points.map((p) => p.cum)
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals))
  const lo = ticks[0]
  const hi = ticks[ticks.length - 1]
  const x = (t: number) => LEFT + ((t - t0) / (t1 - t0)) * plotW
  const y = (v: number) => TOP + (1 - (v - lo) / (hi - lo || 1)) * H
  const xs = points.map((p) => x(ms(p.date)))
  const d = `M${x(t0)},${y(0)}` + points.map((p, i) => `L${xs[i]},${y(p.cum)}`).join('')
  const ext = extremes(points)!
  const xt = timeTicks(t0, t1, Math.max(2, Math.floor(plotW / 56)))

  const nearest = (px: number) => {
    let best = 0
    for (let i = 1; i < xs.length; i++) if (Math.abs(xs[i] - px) < Math.abs(xs[best] - px)) best = i
    return best
  }
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    setActive(nearest(e.clientX - r.left))
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const step = e.key === 'ArrowLeft' ? -1 : 1
    setActive((i) => Math.min(points.length - 1, Math.max(0, (i ?? (step > 0 ? -1 : points.length)) + step)))
  }

  const marker = (i: number, label: string, above: boolean) => {
    const px = xs[i]
    const py = y(points[i].cum)
    const anchor = px < LEFT + 60 ? 'start' : px > width - RIGHT - 60 ? 'end' : 'middle'
    return (
      <g key={label}>
        <circle cx={px} cy={py} r={4} fill={C.line} stroke={C.surface} strokeWidth={2} />
        <text x={px} y={above ? py - 10 : py + 18} textAnchor={anchor} fontSize={11} fill={C.ink2}>
          {label} {formatNet(points[i].cum, currency)}
        </text>
      </g>
    )
  }
  const showTrough = ext.trough !== ext.peak && points[ext.trough].cum < 0
  const p = active == null ? null : points[active]

  return (
    <div ref={ref} className="relative">
      {width > 0 && (
        <svg
          width={width}
          height={TOP + H + AXIS + 4}
          role="img"
          aria-label={`Cumulative net over time, ending at ${formatNet(points[points.length - 1].cum, currency)}. Use arrow keys to step through days.`}
          tabIndex={0}
          className="touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-muted"
          onPointerMove={onMove}
          onPointerDown={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          {ticks.map((v) => (
            <g key={v}>
              <line x1={LEFT} x2={width - RIGHT} y1={y(v)} y2={y(v)} stroke={v === 0 ? C.axis : C.grid} strokeWidth={1} />
              <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" fontSize={11} fill={C.ink2} className="tabular-nums">
                {formatAxisMoney(v, currency)}
              </text>
            </g>
          ))}
          {xt.map((t) => (
            <text key={t.t} x={x(t.t)} y={TOP + H + 16} textAnchor="middle" fontSize={11} fill={C.ink2}>{t.label}</text>
          ))}
          <path d={d} fill="none" stroke={C.line} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
          {marker(ext.peak, 'Peak', true)}
          {showTrough && marker(ext.trough, 'Low', false)}
          {p && active != null && (
            <g pointerEvents="none">
              <line x1={xs[active]} x2={xs[active]} y1={TOP} y2={TOP + H} stroke={C.ink2} strokeWidth={1} />
              <circle cx={xs[active]} cy={y(p.cum)} r={5} fill={C.line} stroke={C.surface} strokeWidth={2} />
            </g>
          )}
        </svg>
      )}
      {p && active != null && (
        <Tooltip x={xs[active]} width={width}>
          <p className="text-sm font-semibold text-ink tabular-nums">{formatNet(p.cum, currency)}</p>
          <p className="text-muted">{dayLabelLong(p.date)} · day {formatNet(p.net, currency)}</p>
        </Tooltip>
      )}
    </div>
  )
}
