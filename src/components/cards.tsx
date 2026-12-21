import type { ReactNode } from 'react'
import { caret } from './styles'

export function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} style={caret}
        className="w-full appearance-none rounded-xl border border-slate-700 bg-slate-950 bg-[length:10px] bg-[right_0.8rem_center] bg-no-repeat px-3 py-2.5 text-sm">
        {children}
      </select>
    </label>
  )
}

export function Card({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-slate-900 p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  )
}

export function ViewToggle({ table, onChange }: { table: boolean; onChange: (t: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!table)} aria-pressed={table}
      className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 active:bg-slate-800">
      {table ? 'Chart' : 'Table'}
    </button>
  )
}

export function Tile({ label, value, sub, className = '' }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className="rounded-2xl bg-slate-900 px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold ${className}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

