import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router'
import BreakdownList from '../components/charts/BreakdownList'
import CumulativeChart from '../components/charts/CumulativeChart'
import MonthlyChart from '../components/charts/MonthlyChart'
import MonthTable from '../components/charts/MonthTable'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import { Card, Select, Tile, ViewToggle } from '../components/cards'
import Picker from '../components/Picker'
import { netClass } from '../components/styles'
import { Segmented } from '../components/ui'
import { useAuth } from '../lib/auth-context'
import { useData } from '../lib/data-context'
import { isNewUser, onboardingDone } from '../lib/onboarding'
import { currencyOptions, formatDuration, formatNet, plural } from '../lib/format'
import { todayLocal } from '../lib/parse'
import {
  applyFilters, breakdown, cumulative, currenciesUsed, DEFAULT_FILTERS, filterChoices, kpis, maxDrawdown, monthly,
  rangeOptions, type Choice, type Dimension, type Filters, type FormatFilter, type OnlineFilter,
} from '../lib/stats'
import { FORMAT_LABELS } from '../lib/types'

const STORAGE_KEY = 'poker.dashboard'

function loadFilters(): Partial<Filters> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Filters>
  } catch {
    return {}
  }
}

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'venue', label: 'Venue' },
  { value: 'game', label: 'Game' },
  { value: 'stakes', label: 'Stakes' },
  { value: 'online', label: 'Live/Online' },
]

function DashboardBody() {
  const userId = useAuth().session?.user.id
  const { sessions, venues, settings } = useData()
  const currencies = useMemo(() => currenciesUsed(sessions), [sessions])
  const [stored, setStored] = useState<Partial<Filters>>(loadFilters)
  const [open, setOpen] = useState(false)
  const [dim, setDim] = useState<Dimension>('venue')
  const [tables, setTables] = useState({ cum: false, month: false })

  const f: Filters = useMemo(() => {
    const fallback = currencies.includes(settings.currency) ? settings.currency : currencies[0] ?? settings.currency
    return { ...DEFAULT_FILTERS, ...stored, currency: stored.currency && currencies.includes(stored.currency) ? stored.currency : fallback }
  }, [stored, currencies, settings.currency])
  const set = (patch: Partial<Filters>) => setStored((s) => ({ ...s, ...patch }))
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(stored)), [stored])

  const today = todayLocal()
  const ranges = useMemo(() => rangeOptions(sessions), [sessions])
  // Choices (and their nets) follow currency, format and live/online, but not the date range,
  // so a picked venue doesn't vanish when the range changes.
  const choices = useMemo(() => filterChoices(
    applyFilters(sessions, { ...f, range: 'all', venueId: '', game: '', stakes: '', tag: '' }, today), venues,
  ), [sessions, f, today, venues])
  const rows = useMemo(() => applyFilters(sessions, f, today), [sessions, f, today])
  const k = useMemo(() => kpis(rows), [rows])
  const cum = useMemo(() => cumulative(rows), [rows])
  const months = useMemo(() => monthly(rows), [rows])
  const groups = useMemo(() => breakdown(rows, dim, venues), [rows, dim, venues])

  const extra = [f.online !== 'all', f.format !== 'poker', f.venueId, f.game, f.stakes, f.tag].filter(Boolean).length
  const rangeLabel = ranges.find((r) => r.value === f.range)?.label ?? 'All time'
  const reset = () => setStored({ range: f.range, currency: stored.currency })
  const money = (v: number | null) => (v == null ? '—' : formatNet(v, f.currency))
  // Filter choices, biggest swings first, each with its net in the current currency.
  const withAny = (list: Choice[]) => [
    { value: '', label: 'Any' },
    ...list.map((c) => ({ value: c.value, label: c.label, detail: <span className={netClass(c.net)}>{formatNet(c.net, f.currency)}</span> })),
  ]

  if (isNewUser(sessions, venues) && !onboardingDone(userId)) return <Navigate to="/welcome" replace />
  if (sessions.every((s) => s.status !== 'completed')) {
    return (
      <div className="rounded-xl border border-line bg-surface p-6 text-center">
        <p className="font-semibold">No sessions yet</p>
        <p className="mt-1 text-sm text-muted">Your stats show up here once you log a session.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link to="/add" className="rounded bg-ink px-5 py-2.5 font-semibold text-surface">Add a session</Link>
          <Link to="/settings/import" className="rounded border border-line px-5 py-2.5 font-medium active:bg-stone">Import CSV</Link>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* One filter row scopes everything below it. */}
      <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1">
        <Picker label="Date range" variant="chip" value={f.range} options={ranges} onChange={(range) => set({ range })} />
        {currencies.length > 1 && (
          <Picker label="Currency" variant="chip" value={f.currency} options={currencyOptions(undefined, currencies)}
            onChange={(currency) => set({ currency, venueId: '', stakes: '' })} />
        )}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
          className={`shrink-0 rounded border px-3.5 py-2 text-sm font-medium ${extra ? 'border-ink bg-ink text-surface' : 'border-line bg-surface text-ink'}`}>
          Filters{extra ? ` · ${extra}` : ''}
        </button>
      </div>

      {open && (
        <div className="animate-fade space-y-3 rounded-xl border border-line bg-surface p-4">
          <Segmented<OnlineFilter> value={f.online} onChange={(online) => set({ online })}
            options={[{ value: 'all', label: 'All' }, { value: 'live', label: 'Live' }, { value: 'online', label: 'Online' }]} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Format" value={f.format} onChange={(v) => set({ format: v as FormatFilter })}
              options={[{ value: 'poker', label: 'All poker' }, ...(Object.keys(FORMAT_LABELS) as (keyof typeof FORMAT_LABELS)[]).map((x) => ({ value: x, label: FORMAT_LABELS[x] }))]} />
            <Select label="Venue" value={f.venueId} onChange={(venueId) => set({ venueId })} options={withAny(choices.venues)} />
            <Select label="Game" value={f.game} onChange={(game) => set({ game })} options={withAny(choices.games)} />
            <Select label="Stakes" value={f.stakes} onChange={(stakes) => set({ stakes })} options={withAny(choices.stakes)} />
            {choices.tags.length > 0 && <Select label="Tag" value={f.tag} onChange={(tag) => set({ tag })} options={withAny(choices.tags)} />}
          </div>
          {extra > 0 && (
            <button type="button" onClick={reset} className="text-sm font-medium text-muted active:text-ink">Reset filters</button>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-line bg-surface p-6 text-center">
          <p className="font-semibold">No sessions match</p>
          <p className="mt-1 text-sm text-muted">{rangeLabel}{extra ? ` with ${plural(extra, 'filter')}` : ''}.</p>
          {(extra > 0 || f.range !== 'all') && (
            <button type="button" onClick={() => setStored({ currency: stored.currency })} className="mt-4 rounded border border-line px-5 py-2 font-medium active:bg-stone">
              Show all time
            </button>
          )}
        </div>
      ) : (
        <>
          <section>
            <p className="text-sm text-muted">Net · {rangeLabel}</p>
            <p className={`text-5xl font-semibold tracking-tight ${netClass(k.net)}`}>{formatNet(k.net, f.currency)}</p>
            <p className="mt-1 text-sm text-muted">
              {plural(k.sessions, 'session')}
              {k.summaryRows > 0 && ` + ${plural(k.summaryRows, 'monthly total')}`}
            </p>
          </section>

          <div className="grid grid-cols-2 gap-3">
            <Tile label="Win rate" value={k.winRate == null ? '—' : `${Math.round(k.winRate * 100)}%`} sub={`${k.wins} of ${k.sessions} sessions won`} />
            <Tile label="Avg per session" value={money(k.avg)} className={netClass(k.avg)} />
            <Tile label="Per hour" value={k.perHour == null ? '—' : `${formatNet(k.perHour, f.currency)}/hr`} className={netClass(k.perHour)}
              sub={k.timedSessions ? `from ${plural(k.timedSessions, 'session')} with a length` : 'no session lengths logged'} />
            <Tile label="Hours played" value={k.minutes ? formatDuration(k.minutes) : '—'} sub={k.minutes ? `avg ${formatDuration(k.minutes / k.timedSessions)}` : undefined} />
            <Tile label="Std dev per session" value={k.stdDev == null ? '—' : formatNet(k.stdDev, f.currency).replace('+', '±')} />
            <Tile label="Max drawdown" value={formatNet(-maxDrawdown(cum), f.currency)} sub="largest drop from a high" />
          </div>

          <Card title="Cumulative net" subtitle={`Running total by day · ${f.currency}`} action={<ViewToggle table={tables.cum} onChange={(cum) => setTables((t) => ({ ...t, cum }))} />}>
            {tables.cum ? <MonthTable months={months} currency={f.currency} /> : <CumulativeChart points={cum} currency={f.currency} />}
          </Card>

          <Card title="Net by month" subtitle={plural(months.length, 'month')} action={<ViewToggle table={tables.month} onChange={(month) => setTables((t) => ({ ...t, month }))} />}>
            {tables.month ? <MonthTable months={months} currency={f.currency} /> : <MonthlyChart months={months} currency={f.currency} />}
            {!tables.month && (
              <div className="mt-2 flex gap-4 text-xs text-muted">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-win-mark" />Up month</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-loss-mark" />Down month</span>
              </div>
            )}
          </Card>

          <Card title="Breakdown" subtitle="Net, best first">
            <div className="mb-4"><Segmented<Dimension> value={dim} onChange={setDim} options={DIMENSIONS} /></div>
            <BreakdownList key={dim} rows={groups} currency={f.currency} />
          </Card>
        </>
      )}
    </div>
  )
}

export default function Dashboard() {
  return (
    <>
      <PageHeader title="Dashboard" />
      <DataGate><DashboardBody /></DataGate>
    </>
  )
}
