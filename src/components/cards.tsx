import type { ReactNode } from 'react'
import Picker, { type PickerOption } from './Picker'

export function Select({ label, value, options, onChange }: { label: string; value: string; options: PickerOption<string>[]; onChange: (v: string) => void }) {
  return (
    <div className="space-y-1">
      <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
      <Picker label={label} value={value} options={options} onChange={onChange} variant="filter" />
    </div>
  )
}

export function Card({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">{title}</h2>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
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
      className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink active:bg-stone">
      {table ? 'Chart' : 'Table'}
    </button>
  )
}

export function Tile({ label, value, sub, className = '' }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface px-4 py-3">
      <p className="text-xs text-muted">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold ${className}`}>{value}</p>
      {sub && <p className="text-xs text-muted">{sub}</p>}
    </div>
  )
}

