import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Card, Tile } from '../components/cards'
import { dayLabelLong, monthShort, signColor } from '../components/charts/theme'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import { caret, chipSelect, netClass } from '../components/styles'
import { Segmented } from '../components/ui'
import { useData } from '../lib/data-context'
import { currencySymbol, formatNet, formatStakes, plural } from '../lib/format'
import { gameLabel } from '../lib/games'
import { todayLocal } from '../lib/parse'
import {
  applyFilters, breakdown, cumulative, currenciesUsed, DEFAULT_FILTERS, extremes, kpis, monthly, rangeOptions, rankings,
  streaks, topMonths, topSessions, type BreakdownRow, type Dimension, type Filters, type Metric, type RangeKey, type Streak,
} from '../lib/stats'
import type { Session } from '../lib/types'

const STORAGE_KEY = 'poker.insights'

interface Prefs {
  range: RangeKey
  currency?: string
  minSessions: number
}

function loadPrefs(): Prefs {
  try {
    return { range: 'all', minSessions: 5, ...(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<Prefs>) }
  } catch {
    return { range: 'all', minSessions: 5 }
  }
}

const DIMENSIONS: { value: Dimension; label: string }[] = [
  { value: 'venue', label: 'Venue' },
  { value: 'game', label: 'Game' },
  { value: 'stakes', label: 'Stakes' },
]
const METRICS: { value: Metric; label: string }[] = [
  { value: 'net', label: 'Total' },
  { value: 'avg', label: 'Per session' },
  { value: 'perHour', label: 'Per hour' },
]

const shortDay = (iso: string) => dayLabelLong(iso).replace(/, \d{4}$/, '')
const span = (s: Streak) => (s.from === s.to ? dayLabelLong(s.from) : `${shortDay(s.from)} – ${dayLabelLong(s.to)}`)

function Rankings({ rows, currency, minSessions, setMin, dim, setDim }: {
  rows: BreakdownRow[]; currency: string; minSessions: number; setMin: (n: number) => void; dim: Dimension; setDim: (d: Dimension) => void
}) {
  const [metric, setMetric] = useState<Metric>('net')
  const { ranked, hidden } = rankings(rows, metric, minSessions)
  const value = (r: BreakdownRow) => r[metric]!
  const lo = Math.min(0, ...ranked.map(value))
  const hi = Math.max(0, ...ranked.map(value))
  const range = hi - lo || 1
  const zero = (-lo / range) * 100
  const fmt = (v: number) => formatNet(v, currency) + (metric === 'perHour' ? '/hr' : '')
  const sample = (r: BreakdownRow) =>
    metric === 'perHour' ? `${plural(r.sessions, 'session')} · ${Math.round(r.minutes / 60)}h logged` : plural(r.sessions, 'session')

  return (
    <Card title="Rankings" subtitle={`Minimum ${plural(minSessions, 'session')} to rank`}
      action={
        <div className="flex items-center rounded-lg border border-slate-700 text-sm" role="group" aria-label="Minimum sessions">
          <button type="button" aria-label="Fewer" onClick={() => setMin(Math.max(1, minSessions - 1))} className="px-2.5 py-1 active:bg-slate-800">−</button>
          <span className="min-w-6 text-center tabular-nums">{minSessions}</span>
          <button type="button" aria-label="More" onClick={() => setMin(Math.min(50, minSessions + 1))} className="px-2.5 py-1 active:bg-slate-800">+</button>
        </div>
      }>
      <div className="space-y-2">
        <Segmented<Dimension> value={dim} onChange={setDim} options={DIMENSIONS} />
        <Segmented<Metric> value={metric} onChange={setMetric} options={METRICS} />
      </div>
      {ranked.length === 0 ? (
        <p className="mt-4 text-sm text-slate-400">
          {metric === 'perHour' ? 'Nothing to rank by hour yet: log session lengths (or use the live timer).' : 'Nothing meets the minimum yet. Lower it with −.'}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {ranked.map((r, i) => {
            const v = value(r)
            return (
              <li key={r.key} className="flex items-start gap-3">
                <span className="w-5 pt-0.5 text-right text-xs text-slate-500 tabular-nums">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-3">
                    <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.label}</span>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums ${netClass(v)}`}>{fmt(v)}</span>
                  </div>
                  <p className="text-xs text-slate-500">{sample(r)}</p>
                  <div className="relative mt-1.5 h-1.5" aria-hidden>
                    {lo < 0 && <div className="absolute inset-y-[-2px] w-px bg-slate-600" style={{ left: `${zero}%` }} />}
                    <div className="absolute inset-y-0" style={{
                      left: v >= 0 ? `${zero}%` : `${zero - (-v / range) * 100}%`,
                      width: `max(${(Math.abs(v) / range) * 100}%, 2px)`,
                      background: signColor(v),
                      borderRadius: v >= 0 ? '0 4px 4px 0' : '4px 0 0 4px',
                    }} />
                  </div>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      {hidden > 0 && ranked.length > 0 && (
        <p className="mt-3 text-xs text-slate-500">{hidden} more below the minimum{metric === 'perHour' ? ' or without lengths' : ''}.</p>
      )}
    </Card>
  )
}

function SessionLine({ s, venue }: { s: Session; venue: string }) {
  const meta = [dayLabelLong(s.date), [formatStakes(s.stakes, s.currency), gameLabel(s.games)].filter(Boolean).join(' ')].filter(Boolean)
  return (
    <Link to={`/sessions/${s.id}`} className="flex items-center gap-3 py-2.5 active:bg-slate-800">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{venue}</p>
        <p className="truncate text-xs text-slate-500">{meta.join(' · ')}</p>
      </div>
      <span className={`shrink-0 text-sm font-semibold tabular-nums ${netClass(s.net)}`}>{formatNet(s.net ?? 0, s.currency)}</span>
    </Link>
  )
}

function InsightsBody() {
  const { sessions, venues, settings } = useData()
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs)
  const [dim, setDim] = useState<Dimension>('venue')
  const [topKind, setTopKind] = useState<'wins' | 'losses'>('wins')
  useEffect(() => localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs)), [prefs])

  const currencies = useMemo(() => currenciesUsed(sessions), [sessions])
  const currency = prefs.currency && currencies.includes(prefs.currency)
    ? prefs.currency
    : currencies.includes(settings.currency) ? settings.currency : currencies[0] ?? settings.currency
  const ranges = useMemo(() => rangeOptions(sessions), [sessions])
  const today = todayLocal()
  const f: Filters = useMemo(() => ({ ...DEFAULT_FILTERS, range: prefs.range, currency }), [prefs.range, currency])
  const rows = useMemo(() => applyFilters(sessions, f, today), [sessions, f, today])
  const tableGames = useMemo(() => applyFilters(sessions, { ...f, format: 'table_game' }, today), [sessions, f, today])
  const venueName = useMemo(() => new Map(venues.map((v) => [v.id, v.name])), [venues])

  const k = useMemo(() => kpis(rows), [rows])
  const cum = useMemo(() => cumulative(rows), [rows])
  const ext = extremes(cum)
  const months = useMemo(() => monthly(rows), [rows])
  const st = useMemo(() => streaks(rows), [rows])
  const groups = useMemo(() => breakdown(rows, dim, venues), [rows, dim, venues])
  const years = useMemo(() => {
    if (prefs.range !== 'all') return []
    const by = new Map<string, Session[]>()
    for (const s of rows) by.set(s.date.slice(0, 4), [...(by.get(s.date.slice(0, 4)) ?? []), s])
    return [...by.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([y, list]) => ({ y, k: kpis(list) }))
  }, [rows, prefs.range])

  const rangeLabel = ranges.find((r) => r.value === prefs.range)?.label ?? 'All time'
  const isYear = prefs.range.startsWith('y')
  const tableNet = Math.round(tableGames.reduce((a, s) => a + (s.net ?? 0), 0) * 100) / 100
  const bigWin = topSessions(rows, 1, 1)[0]
  const bigLoss = topSessions(rows, 1, -1)[0]
  const bestMonth = topMonths(months, 1, 1)[0]
  const worstMonth = topMonths(months, 1, -1)[0]
  const top = topSessions(rows, 5, topKind === 'wins' ? 1 : -1)
  const money = (v: number) => formatNet(v, currency)
  const where = (s: Session) => [venueName.get(s.venue_id), formatStakes(s.stakes, s.currency)].filter(Boolean).join(' · ')

  return (
    <div className="space-y-4">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        <select aria-label="Period" value={prefs.range} onChange={(e) => setPrefs({ ...prefs, range: e.target.value as RangeKey })} className={chipSelect} style={caret}>
          {ranges.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
        </select>
        {currencies.length > 1 && (
          <select aria-label="Currency" value={currency} onChange={(e) => setPrefs({ ...prefs, currency: e.target.value })} className={chipSelect} style={caret}>
            {currencies.map((c) => <option key={c} value={c}>{c} ({currencySymbol(c)})</option>)}
          </select>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-2xl bg-slate-900 p-6 text-center">
          <p className="font-semibold">No sessions in this period</p>
          <p className="mt-1 text-sm text-slate-400">Pick another period above.</p>
        </div>
      ) : (
        <>
          <section>
            <p className="text-sm text-slate-400">{isYear ? `${rangeLabel} in review` : rangeLabel}</p>
            <p className={`text-5xl font-bold tracking-tight ${netClass(k.net)}`}>{money(k.net)}</p>
            <p className="mt-1 text-sm text-slate-400">
              {plural(k.sessions, 'session')}
              {k.summaryRows > 0 && ` + ${plural(k.summaryRows, 'monthly total')}`}
              {k.stdDev != null && ` · ±${formatNet(k.stdDev, currency).slice(1)} per session`}
            </p>
            {tableGames.length > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                Poker only. Table games: {money(tableNet)} over {plural(tableGames.length, 'session')}; with them, {money(Math.round((k.net + tableNet) * 100) / 100)}.
              </p>
            )}
          </section>

          <div className="grid grid-cols-2 gap-3">
            {bigWin && <Tile label="Biggest win" value={money(bigWin.net!)} className={netClass(1)} sub={`${where(bigWin)} · ${dayLabelLong(bigWin.date)}`} />}
            {bigLoss && <Tile label="Biggest loss" value={money(bigLoss.net!)} className={netClass(-1)} sub={`${where(bigLoss)} · ${dayLabelLong(bigLoss.date)}`} />}
            {ext && <Tile label="Peak" value={money(cum[ext.peak].cum)} sub={dayLabelLong(cum[ext.peak].date)} />}
            {ext && <Tile label="Low" value={money(Math.min(0, cum[ext.trough].cum))} sub={cum[ext.trough].cum < 0 ? dayLabelLong(cum[ext.trough].date) : 'never below zero'} />}
            {bestMonth && <Tile label="Best month" value={money(bestMonth.net)} className={netClass(1)} sub={monthShort(bestMonth.key)} />}
            {worstMonth && <Tile label="Worst month" value={money(worstMonth.net)} className={netClass(-1)} sub={monthShort(worstMonth.key)} />}
          </div>

          <Card title="Streaks" subtitle="Consecutive winning or losing sessions">
            <dl className="divide-y divide-slate-800 text-sm">
              {([
                ['Longest winning streak', st.longestWin],
                ['Longest losing streak', st.longestLoss],
              ] as const).map(([label, s]) => (
                <div key={label} className="flex items-baseline gap-3 py-2">
                  <dt className="flex-1">
                    {label}
                    {s && <span className="block text-xs text-slate-500">{span(s)} · {money(s.net)}</span>}
                  </dt>
                  <dd className="font-semibold tabular-nums">{s ? plural(s.length, 'session') : '—'}</dd>
                </div>
              ))}
              <div className="flex items-baseline gap-3 py-2">
                <dt className="flex-1">
                  {isYear ? 'Ended the year on' : 'Current streak'}
                  {st.current && <span className="block text-xs text-slate-500">since {dayLabelLong(st.current.from)} · {money(st.current.net)}</span>}
                </dt>
                <dd className="font-semibold">{st.current ? `${st.current.length} ${st.current.sign > 0 ? 'win' : 'loss'}${st.current.length === 1 ? '' : st.current.sign > 0 ? 's' : 'es'}` : '—'}</dd>
              </div>
            </dl>
          </Card>

          <Rankings rows={groups} currency={currency} minSessions={prefs.minSessions} setMin={(minSessions) => setPrefs({ ...prefs, minSessions })} dim={dim} setDim={setDim} />

          <Card title="Top sessions">
            <Segmented value={topKind} onChange={setTopKind} options={[{ value: 'wins', label: 'Biggest wins' }, { value: 'losses', label: 'Biggest losses' }]} />
            <div className="mt-2 divide-y divide-slate-800">
              {top.length ? top.map((s) => <SessionLine key={s.id} s={s} venue={venueName.get(s.venue_id) ?? 'Unknown venue'} />)
                : <p className="py-3 text-sm text-slate-400">None in this period.</p>}
            </div>
          </Card>

          <Card title="Top months">
            <div className="grid grid-cols-2 gap-4 text-sm">
              {([['Best', 1], ['Worst', -1]] as const).map(([label, dir]) => (
                <div key={label}>
                  <p className="mb-1 text-xs text-slate-400">{label}</p>
                  {topMonths(months, 3, dir).map((m) => (
                    <p key={m.key} className="flex justify-between py-1">
                      <span>{monthShort(m.key)}</span>
                      <span className={`tabular-nums ${netClass(m.net)}`}>{money(m.net)}</span>
                    </p>
                  ))}
                  {topMonths(months, 1, dir).length === 0 && <p className="py-1 text-slate-500">—</p>}
                </div>
              ))}
            </div>
          </Card>

          {years.length > 1 && (
            <Card title="By year">
              <table className="w-full text-sm tabular-nums">
                <thead className="text-xs text-slate-400">
                  <tr>
                    <th className="py-1.5 text-left font-medium">Year</th>
                    <th className="py-1.5 text-right font-medium">Sessions</th>
                    <th className="py-1.5 text-right font-medium">Avg</th>
                    <th className="py-1.5 text-right font-medium">Net</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {years.map(({ y, k: yk }) => (
                    <tr key={y}>
                      <td className="py-2">
                        <button type="button" onClick={() => { setPrefs({ ...prefs, range: `y${y}` as RangeKey }); window.scrollTo(0, 0) }} className="font-medium underline decoration-slate-600 underline-offset-4">{y}</button>
                      </td>
                      <td className="py-2 text-right text-slate-300">{yk.sessions}{yk.summaryRows ? '*' : ''}</td>
                      <td className={`py-2 text-right ${netClass(yk.avg)}`}>{yk.avg == null ? '—' : money(yk.avg)}</td>
                      <td className={`py-2 text-right font-semibold ${netClass(yk.net)}`}>{money(yk.net)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {years.some((x) => x.k.summaryRows) && <p className="mt-2 text-xs text-slate-500">* plus imported monthly totals (in net, not in sessions or average)</p>}
            </Card>
          )}
        </>
      )}
    </div>
  )
}

export default function Insights() {
  return (
    <>
      <PageHeader title="Insights" />
      <DataGate><InsightsBody /></DataGate>
    </>
  )
}
