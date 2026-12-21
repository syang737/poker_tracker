import { useMemo, useState, type ChangeEvent, type DragEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import DataGate from '../../components/DataGate'
import PageHeader from '../../components/PageHeader'
import Picker from '../../components/Picker'
import { netClass } from '../../components/styles'
import { Segmented } from '../../components/ui'
import { parseCsv } from '../../lib/csv'
import {
  FIELD_LABELS, convertRows, detectDateOrder, guessMapping, looksHeaderless, type DateOrder, type Field,
} from '../../lib/csvImport'
import { useData } from '../../lib/data-context'
import { friendlyError } from '../../lib/errors'
import { formatNet, formatStakes, plural } from '../../lib/format'
import { gameLabel } from '../../lib/games'
import { FORMAT_LABELS } from '../../lib/types'
import { useAuth } from '../../lib/auth-context'
import { finishOnboarding } from '../../lib/onboarding'
import { BackLink } from './sections'

const card = 'rounded-xl border border-line bg-surface'
const FIELD_OPTIONS = (Object.keys(FIELD_LABELS) as Field[]).map((f) => ({ value: f, label: FIELD_LABELS[f] }))

interface Loaded {
  name: string
  headers: string[]
  rows: string[][]
  firstLine: number
}

function readFile(name: string, text: string): Loaded | string {
  const all = parseCsv(text)
  if (all.length === 0) return 'That file is empty.'
  const headerless = looksHeaderless(all[0])
  const width = Math.max(...all.map((r) => r.length))
  const headers = headerless
    ? Array.from({ length: width }, (_, i) => `Column ${i + 1}`)
    : Array.from({ length: width }, (_, i) => all[0][i] || `Column ${i + 1}`)
  const rows = headerless ? all : all.slice(1)
  if (rows.length === 0) return 'No rows below the header.'
  return { name, headers, rows, firstLine: headerless ? 1 : 2 }
}

function FilePick({ onLoad }: { onLoad: (f: Loaded) => void }) {
  const [error, setError] = useState('')
  const [over, setOver] = useState(false)
  const take = async (file: File | undefined) => {
    if (!file) return
    const res = readFile(file.name, await file.text())
    if (typeof res === 'string') setError(res); else onLoad(res)
  }
  const onDrop = (e: DragEvent) => { e.preventDefault(); setOver(false); void take(e.dataTransfer.files[0]) }
  return (
    <div className="space-y-3">
      <label onDragOver={(e) => { e.preventDefault(); setOver(true) }} onDragLeave={() => setOver(false)} onDrop={onDrop}
        className={`flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-6 text-center ${over ? 'border-ink bg-stone' : 'border-axis bg-surface'}`}>
        <span className="font-medium">Choose a CSV file</span>
        <span className="hidden text-sm text-muted md:block">or drop it here</span>
        <input type="file" accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values" className="sr-only"
          onChange={(e: ChangeEvent<HTMLInputElement>) => void take(e.target.files?.[0])} />
      </label>
      {error && <p className="text-sm text-loss">{error}</p>}
      <div className="space-y-1 px-1 text-sm text-muted">
        <p>One row per session. Columns are matched by name and content, and you can fix any guess before importing.</p>
        <p>Needs a date and a result: a net column, or buy-in and cash-out. Everything else is optional.</p>
        <p>From Google Sheets: File → Download → Comma-separated values.</p>
      </div>
    </div>
  )
}

function Mapper({ file, onReset, onDone }: { file: Loaded; onReset: () => void; onDone: () => void }) {
  const { venues, sessions, settings, importSessions } = useData()
  const [mapping, setMapping] = useState<Field[]>(() => guessMapping(file.headers, file.rows))
  const dateCol = mapping.indexOf('date')
  const detected = useMemo(
    () => detectDateOrder(file.rows.map((r) => r[dateCol >= 0 ? dateCol : mapping.indexOf('start')] ?? '')),
    [file.rows, dateCol, mapping],
  )
  const [orderPick, setOrderPick] = useState<DateOrder | null>(null)
  const dateOrder = orderPick ?? detected.order
  const [fallbackVenue, setFallbackVenue] = useState('Unknown')
  const [skipDupes, setSkipDupes] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const parsed = useMemo(
    () => convertRows(file.headers, file.rows, mapping, {
      dateOrder, fallbackVenue, defaultCurrency: settings.currency, venues, existing: sessions,
    }, file.firstLine),
    [file, mapping, dateOrder, fallbackVenue, settings.currency, venues, sessions],
  )
  const valid = parsed.filter((p) => p.input)
  const dupes = valid.filter((p) => p.duplicate)
  const toImport = skipDupes ? valid.filter((p) => !p.duplicate) : valid
  const failed = parsed.filter((p) => !p.input)
  const warned = toImport.filter((p) => p.warnings.length > 0)
  const known = new Set(venues.map((v) => v.name.toLowerCase()))
  const newVenues = [...new Map(toImport.filter((p) => !known.has(p.venueName.toLowerCase())).map((p) => [p.venueName.toLowerCase(), p.venueName])).values()]
  const currencies = [...new Set(toImport.map((p) => p.input!.currency))]
  const needsFallback = parsed.some((p) => p.venueName === fallbackVenue)

  const has = (f: Field) => mapping.includes(f)
  const missing: string[] = []
  if (!has('date') && !has('start')) missing.push('a date column')
  if (!has('net') && !(has('buy_in') && has('cash_out'))) missing.push('a net column, or buy-in and cash-out')

  const setField = (col: number, f: Field) => setMapping((m) => m.map((x, i) => (i === col ? f : x)))

  async function run() {
    setBusy(true)
    setError('')
    try {
      await importSessions(toImport.map((p) => ({ venueName: p.venueName, input: p.input! })))
      onDone()
    } catch (e) {
      setError(friendlyError(e))
      setBusy(false)
    }
  }

  const samples = (col: number) => file.rows.map((r) => r[col] ?? '').filter(Boolean).slice(0, 3)

  return (
    <div className="space-y-6">
      <div className="flex items-baseline justify-between gap-3 px-1">
        <p className="min-w-0 truncate text-sm"><span className="font-medium">{file.name}</span> <span className="text-muted">· {plural(file.rows.length, 'row')}</span></p>
        <button type="button" onClick={onReset} className="shrink-0 text-sm text-sage">Choose another</button>
      </div>

      <section className="space-y-2">
        <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">Columns</h2>
        <div className={`${card} divide-y divide-line`}>
          {file.headers.map((h, col) => (
            <div key={col} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className={`truncate font-medium ${mapping[col] === 'ignore' ? 'text-muted' : ''}`}>{h}</p>
                <p className="truncate text-xs text-muted">{samples(col).join(' · ') || 'empty'}</p>
              </div>
              <div className="w-40 shrink-0 md:w-48">
                <Picker label={`"${h}" is`} variant="filter" value={mapping[col]} options={FIELD_OPTIONS} onChange={(f) => setField(col, f)} />
              </div>
            </div>
          ))}
        </div>
        <p className="px-1 text-xs text-muted">Several buy-in or cash-out columns (rebuys, add-ons) are added together.</p>
        {missing.length > 0 && <p className="px-1 text-sm text-loss">Still need {missing.join(' and ')}.</p>}
      </section>

      {(detected.ambiguous || orderPick) && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">Dates like 3/5</h2>
          <Segmented value={dateOrder} onChange={setOrderPick}
            options={[{ value: 'mdy', label: 'Mar 5 (US)' }, { value: 'dmy', label: '3 May' }]} />
        </section>
      )}

      {needsFallback && (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">Rows without a venue go to</h2>
          <Picker label="Venue" value={fallbackVenue} onChange={setFallbackVenue}
            options={[...new Set(['Unknown', ...venues.filter((v) => !v.archived).map((v) => v.name)])].map((n) => ({ value: n, label: n }))} />
        </section>
      )}

      {missing.length === 0 && (
        <>
          <section className="space-y-2">
            <h2 className="px-1 text-xs font-semibold tracking-wide text-muted uppercase">Preview</h2>
            <div className={`${card} divide-y divide-line`}>
              {toImport.slice(0, 8).map((p) => {
                const s = p.input!
                const what = s.format === 'table_game' ? gameLabel(s.games)
                  : [s.format === 'cash' ? null : FORMAT_LABELS[s.format], gameLabel(s.games), s.stakes && formatStakes(s.stakes, s.currency)].filter(Boolean).join(' · ')
                return (
                  <div key={p.line} className="flex items-center gap-3 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.venueName}</p>
                      <p className="truncate text-xs text-muted">{s.date} · {what}{s.is_online ? ' · Online' : ''}</p>
                    </div>
                    <span className={`text-sm font-medium tabular-nums ${netClass(s.net)}`}>{formatNet(s.net!, s.currency)}</span>
                  </div>
                )
              })}
              {toImport.length > 8 && <p className="px-4 py-2.5 text-sm text-muted">and {plural(toImport.length - 8, 'more session')}</p>}
              {toImport.length === 0 && <p className="px-4 py-3 text-sm text-muted">Nothing to import.</p>}
            </div>
          </section>

          <section className={`${card} space-y-2 px-4 py-3 text-sm`}>
            {dupes.length > 0 && (
              <label className="flex items-center gap-3">
                <input type="checkbox" checked={skipDupes} onChange={(e) => setSkipDupes(e.target.checked)} className="size-4 accent-ink" />
                <span>Skip {plural(dupes.length, 'likely duplicate')} <span className="text-muted">(same date, venue and net as a saved session)</span></span>
              </label>
            )}
            {newVenues.length > 0 && (
              <p>Creates {plural(newVenues.length, 'venue')}: <span className="text-muted">{newVenues.slice(0, 6).join(', ')}{newVenues.length > 6 ? '…' : ''}</span></p>
            )}
            {(currencies.length > 1 || (currencies[0] && currencies[0] !== settings.currency)) && (
              <p>Currency: {currencies.join(', ')}</p>
            )}
            {failed.length > 0 && (
              <details>
                <summary className="cursor-pointer text-loss">{plural(failed.length, 'row')} can't be imported</summary>
                <ul className="mt-1 space-y-0.5 text-muted">
                  {failed.slice(0, 30).map((p) => <li key={p.line}>Line {p.line}: {p.errors.join('; ')}</li>)}
                </ul>
              </details>
            )}
            {warned.length > 0 && (
              <details>
                <summary className="cursor-pointer">{plural(warned.length, 'row')} imported with notes</summary>
                <ul className="mt-1 space-y-0.5 text-muted">
                  {warned.slice(0, 30).map((p) => <li key={p.line}>Line {p.line}: {p.warnings.join('; ')}</li>)}
                </ul>
              </details>
            )}
            {dupes.length === 0 && newVenues.length === 0 && failed.length === 0 && warned.length === 0 && (
              <p className="text-muted">Everything parsed cleanly.</p>
            )}
          </section>
        </>
      )}

      {error && <p className="text-sm text-loss">{error}</p>}
      <button type="button" disabled={busy || missing.length > 0 || toImport.length === 0} onClick={run}
        className="w-full rounded bg-accent py-3.5 font-semibold text-paper disabled:opacity-40">
        {busy ? 'Importing…' : `Import ${plural(toImport.length, 'session')}`}
      </button>
    </div>
  )
}

/** `onboarding`: the first-run variant, reached from the welcome screen; lands on the dashboard. */
export default function ImportCsv({ onboarding = false }: { onboarding?: boolean }) {
  const [file, setFile] = useState<Loaded | null>(null)
  const navigate = useNavigate()
  const userId = useAuth().session?.user.id
  const done = () => {
    finishOnboarding(userId)
    navigate(onboarding ? '/' : '/sessions', { replace: true })
  }
  const page = (
    <div>
      {onboarding ? (
        <div className="mb-2 flex items-baseline justify-between">
          <Link to="/welcome" replace className="text-sm text-sage">‹ Back</Link>
          <button type="button" onClick={() => { finishOnboarding(userId); navigate('/', { replace: true }) }} className="text-sm text-muted">Skip</button>
        </div>
      ) : <BackLink />}
      <PageHeader title={onboarding ? 'Import past sessions' : 'Import CSV'} subtitle="Sessions from a spreadsheet or another tracker" />
      <DataGate>
        {file ? <Mapper key={file.name + file.rows.length} file={file} onReset={() => setFile(null)} onDone={done} /> : <FilePick onLoad={setFile} />}
      </DataGate>
    </div>
  )
  // Full-screen during onboarding: no tab bar to wander off through.
  return onboarding
    ? <div className="mx-auto min-h-dvh max-w-3xl animate-page px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-10">{page}</div>
    : page
}
