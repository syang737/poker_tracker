import { useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import Sheet from './Sheet'

export interface PickerOption<T extends string> {
  value: T
  label: string
  /** Right-aligned extra, e.g. a net amount. */
  detail?: ReactNode
}

export const Chevron = () => (
  <svg viewBox="0 0 10 6" className="h-1.5 w-2.5 shrink-0 text-muted" aria-hidden>
    <path d="M1 1l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

export const Check = () => (
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
    <path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const TRIGGER = {
  chip: 'flex shrink-0 items-center gap-2 rounded border border-line bg-surface py-2 pr-3 pl-3.5 text-sm font-medium',
  field: 'flex w-full items-center justify-between gap-2 rounded border border-line bg-surface px-4 py-3 text-left text-base',
  compact: 'flex items-center gap-2 rounded border border-line bg-surface px-2.5 py-1.5 text-sm',
  filter: 'flex w-full items-center justify-between gap-2 rounded border border-line bg-canvas px-3 py-2.5 text-left text-sm',
}

/** A home-grown select: a trigger button and a sheet of options. Long lists get a filter box. */
export default function Picker<T extends string>({ label, value, options, onChange, variant = 'field', display }: {
  label: string
  value: T
  options: PickerOption<T>[]
  onChange: (v: T) => void
  variant?: keyof typeof TRIGGER
  /** Trigger text; defaults to the selected option's label. */
  display?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const trigger = useRef<HTMLButtonElement>(null)
  const selected = options.find((o) => o.value === value)
  const q = query.trim().toLowerCase()
  const shown = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options
  const close = () => { setOpen(false); setQuery('') }
  // Up/Down move between options (desktop keyboards); Enter/Space activate the focused button.
  const arrows = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role=option]')]
    const i = items.indexOf(document.activeElement as HTMLElement)
    items[Math.max(0, Math.min(items.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))]?.focus()
  }

  return (
    <>
      <button ref={trigger} type="button" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${display ?? selected?.label ?? ''}`}
        onClick={() => setOpen(true)} className={TRIGGER[variant]}>
        <span className="truncate">{display ?? selected?.label ?? '—'}</span>
        <Chevron />
      </button>
      <Sheet open={open} onClose={close} title={label} anchor={trigger}>
        {options.length > 10 && (
          <div className="px-3 pb-2">
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Filter…" aria-label={`Filter ${label}`}
              className="w-full rounded border border-line bg-canvas px-3 py-2 text-base placeholder:text-muted/70 focus:border-ink focus:outline-none" />
          </div>
        )}
        <div role="listbox" aria-label={label} onKeyDown={arrows}>
          {shown.map((o) => {
            const on = o.value === value
            return (
              <button key={o.value} type="button" role="option" aria-selected={on}
                onClick={() => { onChange(o.value); close() }}
                className={`flex min-h-12 w-full items-center gap-3 rounded px-3 text-left outline-none hover:bg-stone/60 focus-visible:bg-stone active:bg-stone md:min-h-10 ${on ? 'font-semibold' : ''}`}>
                <span className="w-4">{on && <Check />}</span>
                <span className="min-w-0 flex-1 truncate">{o.label}</span>
                {o.detail != null && <span className="shrink-0 text-sm font-normal">{o.detail}</span>}
              </button>
            )
          })}
          {shown.length === 0 && <p className="px-3 py-4 text-sm text-muted">No matches.</p>}
        </div>
      </Sheet>
    </>
  )
}
