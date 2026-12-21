import { useRef, useState } from 'react'
import { addDaysIso, formatTime, friendlyDate, monthGrid, monthTitle, parseIso, shiftMonth } from '../lib/calendar'
import { fromLocalInput, toLocalInput } from '../lib/live'
import { todayLocal } from '../lib/parse'
import { Chevron } from './Picker'
import Sheet from './Sheet'

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

/** Month grid. Days after `max` are disabled. */
function Calendar({ value, onPick, max }: { value: string; onPick: (iso: string) => void; max?: string }) {
  const today = todayLocal()
  const start = parseIso(value || today)
  const [view, setView] = useState({ y: start.y, m: start.m })
  const atMax = max != null && `${view.y}-${String(view.m + 1).padStart(2, '0')}` >= max.slice(0, 7)
  return (
    <div className="px-3">
      <div className="flex items-center justify-between pb-2">
        <button type="button" aria-label="Previous month" onClick={() => setView(shiftMonth(view.y, view.m, -1))}
          className="grid size-10 place-items-center rounded text-lg active:bg-stone">‹</button>
        <span className="text-sm font-semibold">{monthTitle(view.y, view.m)}</span>
        <button type="button" aria-label="Next month" disabled={atMax} onClick={() => setView(shiftMonth(view.y, view.m, 1))}
          className="grid size-10 place-items-center rounded text-lg active:bg-stone disabled:opacity-30">›</button>
      </div>
      <div className="grid grid-cols-7 text-center text-xs text-muted">
        {WEEKDAYS.map((d, i) => <span key={i} className="py-1">{d}</span>)}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center">
        {monthGrid(view.y, view.m).flat().map((d) => {
          const on = d.iso === value
          const disabled = max != null && d.iso > max
          return (
            <button key={d.iso} type="button" disabled={disabled} onClick={() => onPick(d.iso)}
              aria-label={friendlyDate(d.iso, today)} aria-pressed={on}
              className={`mx-auto grid size-10 place-items-center rounded text-sm disabled:opacity-25 ${
                on ? 'bg-ink font-semibold text-surface'
                  : d.iso === today ? 'font-semibold ring-1 ring-line' : d.inMonth ? 'active:bg-stone' : 'text-muted/60 active:bg-stone'}`}>
              {d.day}
            </button>
          )
        })}
      </div>
    </div>
  )
}

const quick = (active: boolean) =>
  `rounded border px-3.5 py-2 text-sm font-medium ${active ? 'border-ink bg-ink text-surface' : 'border-line active:bg-stone'}`

/** Date field ("Today", "Yesterday", "Sat, Dec 20, 2025") with a calendar sheet. */
export function DateField({ label, value, onChange, max = todayLocal() }: {
  label: string; value: string; onChange: (iso: string) => void; max?: string
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const today = todayLocal()
  const pick = (iso: string) => { onChange(iso); setOpen(false) }
  return (
    <>
      <button ref={trigger} type="button" aria-label={`${label}: ${friendlyDate(value, today)}`} onClick={() => setOpen(true)}
        className="flex w-full items-center justify-between gap-2 rounded border border-line bg-surface px-4 py-3 text-left text-base">
        <span>{friendlyDate(value, today)}</span>
        <Chevron />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label} anchor={trigger} width={320}>
        <div className="flex gap-2 px-3 pt-1 pb-3">
          <button type="button" className={quick(value === today)} onClick={() => pick(today)}>Today</button>
          <button type="button" className={quick(value === addDaysIso(today, -1))} onClick={() => pick(addDaysIso(today, -1))}>Yesterday</button>
        </div>
        <Calendar value={value} onPick={pick} max={max} />
      </Sheet>
    </>
  )
}

const STEPS: [string, number][] = [['−1h', -60], ['−15m', -15], ['−5m', -5], ['+5m', 5], ['+15m', 15], ['+1h', 60]]

/**
 * Date + time, as a local "YYYY-MM-DDTHH:MM" string ('' = unset). Time is nudged in steps,
 * which suits "I sat down about 40 minutes ago" better than a clock face.
 */
export function DateTimeField({ label, value, onChange, placeholder = 'Now', allowClear = false }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; allowClear?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const [calendar, setCalendar] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const today = todayLocal()
  const d = fromLocalInput(draft)
  const show = (v: string) => {
    const x = fromLocalInput(v)
    return x ? `${friendlyDate(v.slice(0, 10), today)}, ${formatTime(x)}` : placeholder
  }
  const nudge = (min: number) => {
    const next = new Date((d ?? new Date()).getTime() + min * 60000)
    setDraft(toLocalInput(next > new Date() ? new Date() : next))
  }
  const setDate = (iso: string) => { setDraft(`${iso}T${toLocalInput(d ?? new Date()).slice(11)}`); setCalendar(false) }
  const openSheet = () => { setDraft(value || toLocalInput(new Date())); setCalendar(false); setOpen(true) }

  return (
    <>
      <button ref={trigger} type="button" aria-label={`${label}: ${show(value)}`} onClick={openSheet}
        className="flex w-full items-center justify-between gap-2 rounded border border-line bg-surface px-4 py-3 text-left text-base">
        <span className={value ? '' : 'text-muted'}>{show(value)}</span>
        <Chevron />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={label} anchor={trigger} width={340}
        footer={
          <div className="flex gap-2">
            {allowClear && (
              <button type="button" onClick={() => { onChange(''); setOpen(false) }}
                className="rounded border border-line px-4 py-2.5 font-medium active:bg-stone">{placeholder}</button>
            )}
            <button type="button" onClick={() => { onChange(draft); setOpen(false) }}
              className="flex-1 rounded bg-ink py-2.5 font-semibold text-surface">Done</button>
          </div>
        }>
        <div className="px-3">
          <p className="py-2 text-center text-5xl font-semibold tracking-tight">{d ? formatTime(d) : ''}</p>
          <div className="grid grid-cols-6 gap-1.5 pb-3">
            {STEPS.map(([l, m]) => (
              <button key={l} type="button" onClick={() => nudge(m)} className="rounded border border-line py-2 text-sm active:bg-stone">{l}</button>
            ))}
          </div>
          <div className="flex flex-wrap gap-2 pb-3">
            <button type="button" className={quick(false)} onClick={() => setDraft(toLocalInput(new Date()))}>Now</button>
            <button type="button" className={quick(draft.slice(0, 10) === today)} onClick={() => setDate(today)}>Today</button>
            <button type="button" className={quick(draft.slice(0, 10) === addDaysIso(today, -1))} onClick={() => setDate(addDaysIso(today, -1))}>Yesterday</button>
            <button type="button" className={quick(calendar)} onClick={() => setCalendar(!calendar)}>Other date…</button>
          </div>
        </div>
        {calendar && <Calendar value={draft.slice(0, 10)} onPick={setDate} max={today} />}
      </Sheet>
    </>
  )
}
