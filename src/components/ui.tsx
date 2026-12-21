import type { ReactNode } from 'react'

export function Chip({ selected, onClick, children }: { selected?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`shrink-0 rounded border px-3.5 py-2 text-sm font-medium ${
        selected
          ? 'border-ink bg-ink text-surface'
          : 'border-line bg-surface text-ink active:bg-stone'
      }`}
    >
      {children}
    </button>
  )
}

export function Segmented<T extends string>({
  value, options, onChange,
}: {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-md bg-stone p-1">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={`flex-1 rounded py-2 text-sm font-medium ${
            value === o.value ? 'bg-surface text-ink ring-1 ring-line' : 'text-muted'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Field({ label, error, hint, children }: { label: string; error?: string; hint?: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between">
        <span className="text-xs font-semibold tracking-wide text-muted uppercase">{label}</span>
        {hint && <span className="text-xs text-muted">{hint}</span>}
      </div>
      {children}
      {error && <p className="text-sm text-loss">{error}</p>}
    </div>
  )
}
