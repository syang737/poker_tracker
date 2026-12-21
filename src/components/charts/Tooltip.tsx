import type { ReactNode } from 'react'

/** Tooltip anchored at x (px within the chart container), flipped to stay inside it. */
export default function Tooltip({ x, width, children }: { x: number; width: number; children: ReactNode }) {
  const right = x > width / 2
  return (
    <div
      role="status"
      className="pointer-events-none absolute top-0 z-10 rounded border border-line bg-surface px-2.5 py-1.5 text-xs whitespace-nowrap"
      style={right ? { right: width - x + 8 } : { left: x + 8 }}
    >
      {children}
    </div>
  )
}
