// Small helpers for hand-built SVG charts.
import { currencySymbol } from './format'

/** Clean, evenly spaced tick values covering [min, max] (always includes 0 when in range). */
export function niceTicks(min: number, max: number, target = 4): number[] {
  if (min === max) {
    if (min === 0) return [0]
    ;[min, max] = min > 0 ? [0, min] : [min, 0]
  }
  const raw = (max - min) / target
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw * 0.8)!
  const start = Math.floor(min / step) * step
  const end = Math.ceil(max / step) * step
  const out: number[] = []
  for (let v = start; v <= end + step / 2; v += step) out.push(Math.round(v / step) * step)
  return out
}

/** Axis label: "$800", "-$1,500", "$10K", "-$2.5K" (compact only from 10,000). */
export function formatAxisMoney(value: number, code?: string): string {
  const sym = currencySymbol(code)
  const sign = value < 0 ? '-' : ''
  const abs = Math.abs(value)
  if (abs >= 1e6) return `${sign}${sym}${+(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e4) return `${sign}${sym}${+(abs / 1e3).toFixed(1)}K`
  return `${sign}${sym}${abs.toLocaleString('en-US')}`
}

/** SVG path for a bar from y0 (baseline) to y1, 4px-rounded at the data end only. */
export function barPath(x: number, w: number, y0: number, y1: number, radius = 4): string {
  const h = Math.abs(y1 - y0)
  if (h === 0 || w <= 0) return ''
  const r = Math.min(radius, w / 2, h)
  if (y1 < y0) {
    // grows up: round the top
    return `M${x},${y0}V${y1 + r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 + r}V${y0}Z`
  }
  return `M${x},${y0}V${y1 - r}Q${x},${y1} ${x + r},${y1}H${x + w - r}Q${x + w},${y1} ${x + w},${y1 - r}V${y0}Z`
}
