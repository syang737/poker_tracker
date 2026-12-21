import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import BreakdownList from '../components/charts/BreakdownList'
import CumulativeChart from '../components/charts/CumulativeChart'
import MonthlyChart from '../components/charts/MonthlyChart'
import MonthTable from '../components/charts/MonthTable'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import { netClass } from '../components/styles'
import { Segmented } from '../components/ui'
import { useData } from '../lib/data-context'
import { currencySymbol, formatDuration, formatNet, plural } from '../lib/format'
import { todayLocal } from '../lib/parse'
import {
  applyFilters, breakdown, cumulative, currenciesUsed, DEFAULT_FILTERS, filterChoices, kpis, maxDrawdown, monthly,
  rangeOptions, type Dimension, type Filters, type FormatFilter, type OnlineFilter,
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

const chipSelect =
  'shrink-0 appearance-none rounded-full border border-slate-700 bg-slate-900 py-2 pr-7 pl-3.5 text-sm font-medium text-slate-200 ' +
  'bg-[length:10px] bg-[right_0.7rem_center] bg-no-repeat focus:border-slate-500 focus:outline-none'
const caret = { backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%2394a3b8' stroke-width='1.5'/%3E%3C/svg%3E\")" }

function Select({ label, value, onChange, children }: { label: string; value: string; onChange: (v: string) => void; children: ReactNode }) {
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

function Card({ title, subtitle, action, children }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode }) {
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

function ViewToggle({ table, onChange }: { table: boolean; onChange: (t: boolean) => void }) {
  return (
    <button type="button" onClick={() => onChange(!table)} aria-pressed={table}
      className="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs font-medium text-slate-300 active:bg-slate-800">
      {table ? 'Chart' : 'Table'}
    </button>
  )
}

function Tile({ label, value, sub, className = '' }: { label: string; value: string; sub?: string; className?: string }) {
  return (
    <div className="rounded-2xl bg-slate-900 px-4 py-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className={`mt-0.5 text-xl font-semibold ${className}`}>{value}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
}

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'venue', label: 'Venue' },
  { value: 'game', label: 'Game' },
  { value: 'stakes', label: 'Stakes' },
  { value: 'online', label: 'Live/Online' },
]

function DashboardBody() {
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
  const inCurrency = useMemo(() => sessions.filter((s) => s.status === 'completed' && s.currency === f.currency), [sessions, f.currency])
  const choices = useMemo(() => filterChoices(inCurrency, venues), [inCurrency, venues])
  const rows = useMemo(() => applyFilters(sessions, f, today), [sessions, f, today])
  const k = useMemo(() => kpis(rows), [rows])
  const cum = useMemo(() => cumulative(rows), [rows])
  const months = useMemo(() => monthly(rows), [rows])
  const groups = useMemo(() => breakdown(rows, dim, venues), [rows, dim, venues])

  const extra = [f.online !== 'all', f.format !== 'poker', f.venueId, f.game, f.stakes, f.tag].filter(Boolean).length
  const rangeLabel = ranges.find((r) => r.value === f.range)?.label ?? 'All time'
  const reset = () => setStored({ range: f.range, currency: stored.currency })
  const money = (v: number | null) => (v == null ? '—' : formatNet(v, f.currency))

  if (sessions.every((s) => s.status !== 'completed')) {
    return (
      <div className="rounded-2xl bg-slate-900 p-6 text-center">
        <p className="font-semibold">No sessions yet</p>
        <p className="mt-1 text-sm text-slate-400">Your stats show up here once you log a session.</p>
        <Link to="/add" className="mt-4 inline-block rounded-xl bg-emerald-600 px-5 py-2.5 font-semibold text-white">Add a session</Link>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* One filter row scopes everything below it. */}
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <select aria-label="Date range" value={f.range} onChange={(e) => set({ range: e.target.value as Filters['range'] })} className={chipSelect} style={caret}>
          {ranges.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        {currencies.length > 1 && (
          <select aria-label="Currency" value={f.currency} onChange={(e) => set({ currency: e.target.value, venueId: '', stakes: '' })} className={chipSelect} style={caret}>
            {currencies.map((c) => <option key={c} value={c}>{c} ({currencySymbol(c)})</option>)}
          </select>
        )}
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
          className={`shrink-0 rounded-full border px-3.5 py-2 text-sm font-medium ${extra ? 'border-emerald-500 bg-emerald-500/15 text-emerald-300' : 'border-slate-700 bg-slate-900 text-slate-200'}`}>
          Filters{extra ? ` · ${extra}` : ''}
        </button>
      </div>

      {open && (
        <div className="space-y-3 rounded-2xl bg-slate-900 p-4">
          <Segmented<OnlineFilter> value={f.online} onChange={(online) => set({ online })}
            options={[{ value: 'all', label: 'All' }, { value: 'live', label: 'Live' }, { value: 'online', label: 'Online' }]} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Format" value={f.format} onChange={(v) => set({ format: v as FormatFilter })}>
              <option value="poker">All poker</option>
              {(Object.keys(FORMAT_LABELS) as (keyof typeof FORMAT_LABELS)[]).map((x) => <option key={x} value={x}>{FORMAT_LABELS[x]}</option>)}
            </Select>
            <Select label="Venue" value={f.venueId} onChange={(venueId) => set({ venueId })}>
              <option value="">Any</option>
              {choices.venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
            <Select label="Game" value={f.game} onChange={(game) => set({ game })}>
              <option value="">Any</option>
              {choices.games.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
            <Select label="Stakes" value={f.stakes} onChange={(stakes) => set({ stakes })}>
              <option value="">Any</option>
              {choices.stakes.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            {choices.tags.length > 0 && (
              <Select label="Tag" value={f.tag} onChange={(tag) => set({ tag })}>
                <option value="">Any</option>
                {choices.tags.map((t) => <option key={t} value={t}>#{t}</option>)}
              </Select>
            )}
          </div>
          {extra > 0 && (
            <button type="button" onClick={reset} className="text-sm font-medium text-slate-400 active:text-slate-200">Reset filters</button>
          )}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 p-6 text-center">
          <p className="font-semibold">No sessions match</p>
          <p className="mt-1 text-sm text-slate-400">{rangeLabel}{extra ? ` with ${plural(extra, 'filter')}` : ''}.</p>
          {(extra > 0 || f.range !== 'all') && (
            <button type="button" onClick={() => setStored({ currency: stored.currency })} className="mt-4 rounded-xl border border-slate-700 px-5 py-2 font-medium active:bg-slate-800">
              Show all time
            </button>
          )}
        </div>
      ) : (
        <>
          <section>
            <p className="text-sm text-slate-400">Net · {rangeLabel}</p>
            <p className={`text-5xl font-bold tracking-tight ${netClass(k.net)}`}>{formatNet(k.net, f.currency)}</p>
            <p className="mt-1 text-sm text-slate-400">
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
              <div className="mt-2 flex gap-4 text-xs text-slate-400">
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#338ced]" />Up month</span>
                <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#eb6263]" />Down month</span>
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
