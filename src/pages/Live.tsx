import { DateTimeField } from '../components/DatePicker'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import SessionForm from '../components/SessionForm'
import { inputClass, netClass } from '../components/styles'
import { Field } from '../components/ui'
import { useData } from '../lib/data-context'
import { friendlyError } from '../lib/errors'
import { currencySymbol, formatMoney, formatNet, formatStakes } from '../lib/format'
import { gameLabel } from '../lib/games'
import {
  breakSeconds, endPatch, formatClock, fromLocalInput, pausePatch, playedSeconds, rebuyPatch,
  resumePatch, startInput, toLocalInput,
} from '../lib/live'
import { parseMoney } from '../lib/parse'
import { lastRealSession } from '../lib/sessions'
import { defaultsFromLast } from '../lib/sessionForm'
import type { Session } from '../lib/types'
import { useNow } from '../lib/useNow'

const LAST_REBUY_KEY = 'poker.lastRebuy'

function StartLive() {
  const { sessions, venues, saveSession } = useData()
  return (
    <>
      <p className="mb-5 text-sm text-muted">
        The clock runs from when you tap start, even if you close the app or lock your phone.
      </p>
      <SessionForm
        mode="start"
        initial={defaultsFromLast(lastRealSession(sessions), venues)}
        submitLabel="Start session"
        onStart={async (values) => {
          await saveSession(startInput(values, new Date()))
          localStorage.setItem(LAST_REBUY_KEY, String(values.buyIn))
        }}
      />
    </>
  )
}

function Running({ s }: { s: Session }) {
  const { venues, patchSession, deleteSession } = useData()
  const navigate = useNavigate()
  const now = useNow(1000)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [rebuy, setRebuy] = useState(() => localStorage.getItem(LAST_REBUY_KEY) ?? '')
  const [cashOut, setCashOut] = useState('')
  const [endAt, setEndAt] = useState('') // blank = now
  const [editingStart, setEditingStart] = useState(false)
  const [startValue, setStartValue] = useState(() => toLocalInput(s.start_at ?? new Date()))
  const [notes, setNotes] = useState(s.notes ?? '')

  const venue = venues.find((v) => v.id === s.venue_id)?.name ?? 'Unknown venue'
  const paused = !!s.paused_at
  const played = playedSeconds(s, now)
  const cashOutNum = parseMoney(cashOut)
  const previewNet = cashOutNum === null ? null : Math.round((cashOutNum - (s.buy_in ?? 0)) * 100) / 100
  const startTime = s.start_at ? new Date(s.start_at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '—'

  async function run(fn: () => Promise<unknown>) {
    setBusy(true)
    setError('')
    try {
      await fn()
    } catch (e) {
      setError(friendlyError(e))
    } finally {
      setBusy(false)
    }
  }

  // Background save so notes survive the app closing. Deliberately doesn't set `busy`:
  // tapping "End & save" blurs this field, and a disabled button would swallow that tap.
  const saveNotes = () => {
    if ((s.notes ?? '') === notes.trim()) return
    patchSession(s.id, { notes: notes.trim() || null }).catch((e) => setError(friendlyError(e)))
  }

  const addRebuy = () => {
    const amt = parseMoney(rebuy)
    if (amt === null || amt <= 0) return setError('Enter a rebuy amount')
    localStorage.setItem(LAST_REBUY_KEY, String(amt))
    return run(() => patchSession(s.id, rebuyPatch(s, amt)))
  }

  const saveStart = () => {
    const d = fromLocalInput(startValue)
    if (!d || d > new Date()) return setError('Start time must be in the past')
    return run(async () => {
      await patchSession(s.id, { start_at: d.toISOString(), date: startValue.slice(0, 10) })
      setEditingStart(false)
    })
  }

  const end = () => {
    if (cashOutNum === null || cashOutNum < 0) return setError('Enter your cash-out (0 if you busted)')
    const endDate = endAt ? fromLocalInput(endAt) : new Date()
    if (!endDate || (s.start_at && endDate < new Date(s.start_at))) return setError('End time must be after the start')
    return run(async () => {
      await patchSession(s.id, { ...endPatch(s, cashOutNum, endDate), notes: notes.trim() || null })
      navigate('/sessions', { state: { highlight: s.id } })
    })
  }

  const discard = () => {
    if (!confirm('Discard this live session? Nothing will be saved.')) return
    return run(() => deleteSession(s.id))
  }

  return (
    <div className="space-y-6">
      <section className="relative rounded-xl border border-line bg-surface p-6 text-center">
        {/* Active indicator: a straight vermilion bar, not a glow. */}
        <span aria-hidden className="absolute inset-y-6 left-0 w-0.5 bg-accent" />
        <p className="flex items-center justify-center gap-2 text-sm font-medium text-ink">
          <span className={`size-2.5 rounded-full ${paused ? 'bg-muted' : 'bg-accent'}`} />
          {paused ? 'On break' : 'Live'} · {venue}{s.stakes ? ` · ${formatStakes(s.stakes, s.currency)}` : ''} · {gameLabel(s.games)}
        </p>
        <p className={`mt-3 text-6xl font-semibold tabular-nums ${paused ? 'text-muted' : ''}`}>
          {formatClock(played)}
        </p>
        <p className="mt-2 text-sm text-muted">
          Started {startTime}
          {breakSeconds(s, now) >= 60 && ` · ${Math.round(breakSeconds(s, now) / 60)}m break`}
          {' · '}
          <button type="button" onClick={() => setEditingStart((x) => !x)} className="text-sage">edit</button>
        </p>
        {editingStart && (
          <div className="mt-3 flex gap-2 text-left">
            <div className="min-w-0 flex-1"><DateTimeField label="Start time" value={startValue} onChange={setStartValue} /></div>
            <button type="button" disabled={busy} onClick={() => void saveStart()}
              className="rounded bg-stone px-4 font-medium">Save</button>
          </div>
        )}
        <button type="button" disabled={busy}
          onClick={() => void run(() => patchSession(s.id, paused ? resumePatch(s, new Date()) : pausePatch(new Date())))}
          className={`mt-5 w-full rounded py-3 font-semibold disabled:opacity-60 ${
            paused ? 'bg-ink text-surface' : 'border border-line text-ink active:bg-stone'}`}>
          {paused ? 'Resume' : 'Take a break'}
        </button>
      </section>

      <section className="rounded-xl border border-line bg-surface p-4">
        <div className="flex items-baseline justify-between">
          <span className="text-sm text-muted">Total buy-in</span>
          <span className="text-2xl font-semibold tabular-nums">{formatMoney(s.buy_in ?? 0, s.currency)}</span>
        </div>
        <div className="mt-3 flex gap-2">
          <input inputMode="decimal" placeholder="Rebuy amount" value={rebuy}
            onChange={(e) => setRebuy(e.target.value)} className={inputClass} aria-label="Rebuy amount" />
          <button type="button" disabled={busy} onClick={() => void addRebuy()}
            className="shrink-0 rounded bg-stone px-4 font-medium disabled:opacity-60">+ Rebuy</button>
        </div>
      </section>

      <Field label="Notes" hint="Optional">
        <textarea rows={2} aria-label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)}
          onBlur={saveNotes}
          className={inputClass} />
      </Field>

      <section className="space-y-4 rounded-xl border border-line p-4">
        <h2 className="font-semibold">End session</h2>
        <Field label="Cash-out">
          <input inputMode="decimal" placeholder={`${currencySymbol(s.currency)}0`} value={cashOut}
            onChange={(e) => setCashOut(e.target.value)} className={inputClass} aria-label="Cash-out" />
        </Field>
        <Field label="Ended at">
          <DateTimeField label="End time" value={endAt} onChange={setEndAt} placeholder="Now" allowClear />
        </Field>
        <p className="text-right text-lg font-semibold">
          <span className="mr-2 text-sm font-normal text-muted">Net</span>
          <span className={netClass(previewNet)}>{previewNet === null ? '—' : formatNet(previewNet, s.currency)}</span>
        </p>
        <button type="button" disabled={busy} onClick={() => void end()}
          className="w-full rounded bg-accent py-3.5 text-lg font-semibold text-surface disabled:opacity-60">
          End &amp; save
        </button>
      </section>

      {error && <p className="text-center text-sm text-loss">{error}</p>}

      <button type="button" disabled={busy} onClick={() => void discard()}
        className="w-full py-2 text-sm text-muted">
        Discard session
      </button>
    </div>
  )
}

function LiveContent() {
  const { active } = useData()
  return active ? <Running key={active.id} s={active} /> : <StartLive />
}

export default function Live() {
  const { active } = useData()
  return (
    <>
      <PageHeader title={active ? 'Live session' : 'Start a live session'} />
      <DataGate>
        <LiveContent />
      </DataGate>
    </>
  )
}
