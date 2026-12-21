import type { ReactNode } from 'react'

/** Tooltip anchored at x (px within the chart container), flipped to stay inside it. */
export default function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const right = x > width / 2
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 rounded-lg border border-white/10 bg-slate-800 px-2.5 py-1.5 text-xs whitespace-nowrap shadow-lg"
      style={right ? { right: width - x + 8 } : { left: x + 8 }}
    >
      {children}
    </div>
  )
}
