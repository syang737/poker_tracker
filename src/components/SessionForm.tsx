import { useMemo, useState, type FormEvent } from 'react'
import { friendlyError } from '../lib/errors'
import { useData } from '../lib/data-context'
import { currencySymbol, formatNet, formatStakes, SUPPORTED_CURRENCIES } from '../lib/format'
import { MIXED, toggleGame } from '../lib/games'
import { customGames, recentStakes, recentTags, venuesByRecency } from '../lib/sessions'
import type { StartValues } from '../lib/live'
import { formNet, validateForm, validateStart, type FormErrors, type SessionFormValues } from '../lib/sessionForm'
import { FORMAT_LABELS, POKER_GAMES, TABLE_GAMES, type Format, type SessionInput } from '../lib/types'
import { Chip, Field, Segmented } from './ui'
import { inputClass, netClass } from './styles'

const VENUE_CHIP_LIMIT = 8

export default function SessionForm({
  initial, submitLabel, onSubmit, mode = 'full', onStart,
}: {
  initial: SessionFormValues
  submitLabel: string
  onSubmit?: (input: SessionInput) => Promise<void>
  /** 'start' = starting a live session: no date, result, hours, tags or notes. */
  mode?: 'full' | 'start'
  onStart?: (values: StartValues) => Promise<void>
}) {
  const full = mode === 'full'
  const { venues, sessions, createVenue } = useData()
  const [v, setV] = useState(initial)
  const [errors, setErrors] = useState<FormErrors>({})
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [showAllVenues, setShowAllVenues] = useState(false)
  const [newVenue, setNewVenue] = useState<string | null>(null)
  const [newTag, setNewTag] = useState('')

  const set = <K extends keyof SessionFormValues>(key: K, value: SessionFormValues[K]) =>
    setV((prev) => ({ ...prev, [key]: value }))

  const orderedVenues = useMemo(() => venuesByRecency(venues, sessions), [venues, sessions])
  const shownVenues = useMemo(() => {
    const list = showAllVenues ? orderedVenues : orderedVenues.slice(0, VENUE_CHIP_LIMIT)
    // Always show the selected venue, even if it's past the cutoff or archived.
    const selected = venues.find((x) => x.id === v.venueId)
    return selected && !list.includes(selected) ? [selected, ...list] : list
  }, [orderedVenues, showAllVenues, venues, v.venueId])

  const gameOptions = useMemo(() => {
    const base = v.format === 'table_game' ? TABLE_GAMES : POKER_GAMES
    const extra = customGames(sessions.filter((s) => s.format === v.format), base)
    return [...base, ...extra, ...v.games.filter((g) => !base.includes(g) && !extra.includes(g))]
  }, [v.format, v.games, sessions])

  const stakeOptions = useMemo(() => recentStakes(sessions, v.format, v.currency), [sessions, v.format, v.currency])
  const tagOptions = useMemo(() => [...new Set([...recentTags(sessions), ...v.tags])], [sessions, v.tags])
  const net = formNet(v)

  function pickVenue(id: string) {
    const venue = venues.find((x) => x.id === id)
    setV((prev) => ({ ...prev, venueId: id, isOnline: venue?.is_online_default ?? prev.isOnline }))
  }

  function pickFormat(format: Format) {
    setV((prev) => {
      if (prev.format === format) return prev
      const games = format === 'table_game' ? ['Blackjack'] : prev.format === 'table_game' ? ['NLH'] : prev.games
      return { ...prev, format, games }
    })
  }

  async function addVenue() {
    const name = (newVenue ?? '').trim()
    if (!name) return
    const existing = venues.find((x) => x.name.toLowerCase() === name.toLowerCase())
    if (existing) {
      pickVenue(existing.id)
    } else {
      try {
        const created = await createVenue(name, v.isOnline ? 'online_site' : 'casino', v.isOnline)
        set('venueId', created.id)
      } catch (e) {
        setErrors((x) => ({ ...x, venueId: friendlyError(e) }))
        return
      }
    }
    setNewVenue(null)
  }

  function addTag() {
    const t = newTag.trim().toLowerCase()
    if (t && !v.tags.includes(t)) set('tags', [...v.tags, t])
    setNewTag('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    const result = full ? validateForm(v) : validateStart(v)
    if (!result.ok) {
      setErrors(result.errors)
      return
    }
    setErrors({})
    setSaving(true)
    setSaveError('')
    try {
      if ('input' in result) await onSubmit?.(result.input)
      else await onStart?.(result.values)
    } catch (err) {
      setSaveError(friendlyError(err))
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-6" noValidate>
      {full && (
        <Field label="Date" error={errors.date}>
          <input type="date" value={v.date} onChange={(e) => set('date', e.target.value)} className={inputClass} />
        </Field>
      )}

      <Field label="Venue" error={errors.venueId}>
        <div className="flex flex-wrap gap-2">
          {shownVenues.map((venue) => (
            <Chip key={venue.id} selected={v.venueId === venue.id} onClick={() => pickVenue(venue.id)}>
              {venue.name}
            </Chip>
          ))}
          {orderedVenues.length > VENUE_CHIP_LIMIT && (
            <Chip onClick={() => setShowAllVenues((x) => !x)}>{showAllVenues ? 'Fewer' : 'More…'}</Chip>
          )}
          {newVenue === null && <Chip onClick={() => setNewVenue('')}>+ New</Chip>}
        </div>
        {newVenue !== null && (
          <div className="flex gap-2">
            <input
              autoFocus
              value={newVenue}
              placeholder="Venue name"
              onChange={(e) => setNewVenue(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void addVenue() } }}
              className={inputClass}
            />
            <button type="button" onClick={() => void addVenue()}
              className="rounded-xl bg-slate-700 px-4 font-medium">Add</button>
            <button type="button" onClick={() => setNewVenue(null)}
              className="px-2 text-slate-400">✕</button>
          </div>
        )}
      </Field>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Segmented
          value={v.isOnline ? 'online' : 'live'}
          options={[{ value: 'live', label: 'Live' }, { value: 'online', label: 'Online' }]}
          onChange={(x) => set('isOnline', x === 'online')}
        />
        <Segmented<Format>
          value={v.format}
          options={(['cash', 'tournament', 'table_game'] as Format[]).map((f) => ({ value: f, label: FORMAT_LABELS[f] }))}
          onChange={pickFormat}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-semibold tracking-wide text-slate-400 uppercase">Currency</span>
        <select
          aria-label="Currency"
          value={v.currency}
          onChange={(e) => set('currency', e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm"
        >
          {(SUPPORTED_CURRENCIES.includes(v.currency) ? SUPPORTED_CURRENCIES : [v.currency, ...SUPPORTED_CURRENCIES]).map((c) => (
            <option key={c} value={c}>{c} ({currencySymbol(c)})</option>
          ))}
        </select>
      </div>

      <Field label="Game" error={errors.games} hint={v.format === 'table_game' ? undefined : 'Pick several for a mixed game'}>
        <div className="flex flex-wrap gap-2">
          {gameOptions.map((g) => (
            <Chip key={g} selected={v.games.includes(g)} onClick={() => set('games', toggleGame(v.games, g, v.format))}>
              {g === MIXED ? 'Mixed (unspecified)' : g}
            </Chip>
          ))}
        </div>
        {v.games.length > 1 && (
          <p className="text-sm text-emerald-300/80">Mixed game: {v.games.join(' + ')}</p>
        )}
      </Field>

      {v.format !== 'table_game' && (
        <Field label={v.format === 'tournament' ? 'Buy-in level' : 'Stakes'}>
          {stakeOptions.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {stakeOptions.map((st) => (
                <Chip key={st} selected={v.stakes === st} onClick={() => set('stakes', v.stakes === st ? '' : st)}>
                  {formatStakes(st, v.currency)}
                </Chip>
              ))}
            </div>
          )}
          <div className="relative">
            <span className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-slate-400">{currencySymbol(v.currency)}</span>
            <input
              value={v.stakes}
              inputMode={v.format === 'tournament' ? 'decimal' : 'text'}
              placeholder={v.format === 'tournament' ? 'e.g. 150' : 'e.g. 1/2 or 2/5 + 5/5'}
              onChange={(e) => set('stakes', e.target.value.replace(/[^\d./+ ]/g, ''))}
              className={`${inputClass} pl-9`}
              aria-label="Stakes"
            />
          </div>
        </Field>
      )}

      {!full && (
        <Field label="Buy-in" error={errors.buyIn}>
          <input inputMode="decimal" placeholder={`${currencySymbol(v.currency)}0`} value={v.buyIn}
            onChange={(e) => set('buyIn', e.target.value)} className={inputClass} />
        </Field>
      )}

      {full && (<>
      <Field label="Result">
        <Segmented
          value={v.resultMode}
          options={[{ value: 'inout', label: 'Buy-in / Cash-out' }, { value: 'net', label: 'Net only' }]}
          onChange={(x) => set('resultMode', x)}
        />
        {v.resultMode === 'inout' ? (
          <div className="grid grid-cols-2 gap-3">
            <Field label="Buy-in" error={errors.buyIn}>
              <input inputMode="decimal" placeholder={`${currencySymbol(v.currency)}0`} value={v.buyIn}
                onChange={(e) => set('buyIn', e.target.value)} className={inputClass} />
            </Field>
            <Field label="Cash-out" error={errors.cashOut}>
              <input inputMode="decimal" placeholder={`${currencySymbol(v.currency)}0`} value={v.cashOut}
                onChange={(e) => set('cashOut', e.target.value)} className={inputClass} />
            </Field>
          </div>
        ) : (
          <div className="flex gap-2">
            <div className="w-40 shrink-0">
            <Segmented
              value={v.won ? 'won' : 'lost'}
              options={[{ value: 'won', label: 'Won' }, { value: 'lost', label: 'Lost' }]}
              onChange={(x) => set('won', x === 'won')}
            />
            </div>
            <input inputMode="decimal" placeholder={`${currencySymbol(v.currency)}0`} value={v.netAmount}
              onChange={(e) => set('netAmount', e.target.value.replace(/^[-+]/, ''))}
              className={`${inputClass} flex-1`} />
          </div>
        )}
        {errors.netAmount && <p className="text-sm text-red-400">{errors.netAmount}</p>}
        <p className="text-right text-lg font-semibold">
          <span className="mr-2 text-sm font-normal text-slate-400">Net</span>
          <span className={netClass(net)}>{net === null ? '—' : formatNet(net, v.currency)}</span>
        </p>
      </Field>

      <Field label="Hours played" hint="Optional" error={errors.hours}>
        <input inputMode="decimal" placeholder="e.g. 4.5 or 4:30" value={v.hours}
          onChange={(e) => set('hours', e.target.value)} className={inputClass} />
      </Field>

      <Field label="Tags" hint="Optional">
        {tagOptions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {tagOptions.map((t) => (
              <Chip key={t} selected={v.tags.includes(t)}
                onClick={() => set('tags', v.tags.includes(t) ? v.tags.filter((x) => x !== t) : [...v.tags, t])}>
                #{t}
              </Chip>
            ))}
          </div>
        )}
        <input
          value={newTag}
          placeholder="Add a tag and press Enter"
          onChange={(e) => setNewTag(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addTag() } }}
          onBlur={addTag}
          className={inputClass}
        />
      </Field>

      <Field label="Notes" hint="Optional">
        <textarea rows={3} value={v.notes} onChange={(e) => set('notes', e.target.value)} className={inputClass} />
      </Field>
      </>)}

      {saveError && <p className="text-sm text-red-400">{saveError}</p>}
      <button type="submit" disabled={saving}
        className="w-full rounded-xl bg-emerald-500 py-3.5 text-lg font-semibold text-slate-950 disabled:opacity-60">
        {saving ? 'Saving…' : submitLabel}
      </button>
    </form>
  )
}
