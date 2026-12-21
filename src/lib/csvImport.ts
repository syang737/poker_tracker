/**
 * CSV → sessions: guess what each column means (from its header and its values),
 * then convert rows, flagging errors and likely duplicates. Pure functions; no I/O.
 */
import { MIXED } from './games'
import { bigBlindOf, parseDuration } from './parse'
import { TABLE_GAMES, type Format, type Session, type SessionInput, type Venue } from './types'

export type Field =
  | 'ignore' | 'date' | 'start' | 'end' | 'duration'
  | 'buy_in' | 'cash_out' | 'net'
  | 'venue' | 'online' | 'format' | 'game' | 'stakes' | 'currency' | 'tags' | 'notes'

export const FIELD_LABELS: Record<Field, string> = {
  ignore: "Don't import",
  date: 'Date',
  start: 'Start time',
  end: 'End time',
  duration: 'Length',
  buy_in: 'Buy-in',
  cash_out: 'Cash-out',
  net: 'Net result',
  venue: 'Venue',
  online: 'Live / online',
  format: 'Cash / tourney',
  game: 'Game',
  stakes: 'Stakes',
  currency: 'Currency',
  tags: 'Tags',
  notes: 'Notes',
}

/** Fields that several columns may map to (amounts are summed, text is joined). */
const MULTI: ReadonlySet<Field> = new Set(['buy_in', 'cash_out', 'tags', 'notes'])

export type DateOrder = 'mdy' | 'dmy'

// ---------- value parsers ----------

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const pad = (n: number) => String(n).padStart(2, '0')

function ymd(y: number, m: number, d: number): string | null {
  if (y < 100) y += y < 70 ? 2000 : 1900
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1970 || y > 2100) return null
  const dt = new Date(y, m - 1, d)
  return dt.getMonth() === m - 1 ? `${y}-${pad(m)}-${pad(d)}` : null
}

/** Date as YYYY-MM-DD from ISO, numeric (order decides d/m) or month-name forms. */
export function parseDate(raw: string, order: DateOrder = 'mdy'): string | null {
  const s = raw.trim().toLowerCase().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/, '')
  let m: RegExpMatchArray | null
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\b/))) return ymd(+m[1], +m[2], +m[3])
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/))) {
    return order === 'mdy' ? ymd(+m[3], +m[1], +m[2]) : ymd(+m[3], +m[2], +m[1])
  }
  // "jan 5, 2024", "january 5th 2024"
  if ((m = s.match(/^([a-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{2}|\d{4})\b/))) {
    const mo = MONTHS.indexOf(m[1].slice(0, 3))
    return mo < 0 ? null : ymd(+m[3], mo + 1, +m[2])
  }
  // "5 jan 2024", "5-jan-24"
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?[\s-]+([a-z]{3,9})\.?,?[\s-]+(\d{2}|\d{4})\b/))) {
    const mo = MONTHS.indexOf(m[2].slice(0, 3))
    return mo < 0 ? null : ymd(+m[3], mo + 1, +m[1])
  }
  return null
}

/** Decide day/month order from all values: a first part over 12 means d/m. */
export function detectDateOrder(values: string[]): { order: DateOrder; ambiguous: boolean } {
  let mdy = false
  let dmy = false
  let numeric = false
  for (const v of values) {
    const m = v.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})\b/)
    if (!m) continue
    numeric = true
    if (+m[1] > 12) dmy = true
    if (+m[2] > 12) mdy = true
  }
  if (dmy && !mdy) return { order: 'dmy', ambiguous: false }
  return { order: 'mdy', ambiguous: numeric && !mdy && !dmy }
}

/** A time of day, optionally with a date: "19:30", "7:30 PM", "7pm", "2024-01-05 19:30", ISO with zone. */
export function parseTime(raw: string, order: DateOrder = 'mdy'): { date: string | null; min: number } | null {
  const s = raw.trim()
  if (s === '') return null
  if (/^\d{4}-\d\d-\d\dT\d\d:\d\d.*(Z|[+-]\d\d:?\d\d)$/i.test(s)) {
    const d = new Date(s)
    if (Number.isNaN(d.getTime())) return null
    return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, min: d.getHours() * 60 + d.getMinutes() }
  }
  const m = s.match(/(?:^|[\sT,])(\d{1,2})(?::(\d{2}))?(?::\d{2}(?:\.\d+)?)?\s*([ap])?\.?(m\.?)?$/i)
  if (!m || (m[2] === undefined && !m[3])) return null // a bare number isn't a time
  let h = +m[1]
  const mi = +(m[2] ?? 0)
  if (m[3]) {
    if (h < 1 || h > 12) return null
    h = (h % 12) + (m[3].toLowerCase() === 'p' ? 12 : 0)
  }
  if (h > 23 || mi > 59) return null
  const datePart = s.slice(0, m.index).replace(/[\sT,]+$/, '')
  const date = datePart ? parseDate(datePart, order) : null
  if (datePart && !date) return null
  return { date, min: h * 60 + mi }
}

/**
 * Money: "$1,234.50", "-200", "(200)" (negative), "€1.234,50", "1 200", "+$300", "200 USD".
 * Null if blank or not a number.
 */
export function parseAmount(raw: string): number | null {
  let s = raw.trim().replace(/[\u2212\u2013]/g, '-')
  if (s === '' || s === '-') return null
  let neg = false
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1) }
  s = s.replace(/[A-Za-z$€£¥\s\u00a0']/g, '')
  if (s.startsWith('-')) { neg = !neg; s = s.slice(1) } else if (s.startsWith('+')) s = s.slice(1)
  if (s.endsWith('-')) { neg = !neg; s = s.slice(0, -1) }
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^\d+,\d{1,2}$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.') // European
  } else s = s.replace(/,/g, '')
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return null
  const n = Math.round(Number(s) * 100) / 100
  return neg ? -n : n
}

/** Currency from a code or symbol. */
export function parseCurrency(raw: string): string | null {
  const s = raw.trim()
  if (/^[A-Za-z]{3}$/.test(s)) return s.toUpperCase()
  if (s.includes('€')) return 'EUR'
  if (s.includes('£')) return 'GBP'
  const m = s.match(/\b([A-Z]{3})\b/)
  return m ? m[1] : null
}

const ONLINE_WORDS = /^(online|internet|web|virtual|app|digital)$/i
const LIVE_WORDS = /^(live|in[- ]?person|b&m|brick.*|casino|irl|offline)$/i
const TRUE_WORDS = /^(y|yes|true|t|1|x|✓)$/i
const FALSE_WORDS = /^(n|no|false|f|0)$/i

/** Live/online. `liveColumn` flips yes/no for headers like "Live?". */
export function parseOnline(raw: string, liveColumn = false): boolean | null {
  const s = raw.trim()
  if (ONLINE_WORDS.test(s)) return true
  if (LIVE_WORDS.test(s)) return false
  if (TRUE_WORDS.test(s)) return !liveColumn
  if (FALSE_WORDS.test(s)) return liveColumn
  return null
}

const TABLE_RE: [RegExp, string][] = [
  [/pai ?gow/i, 'Pai Gow'], [/blackjack|\bbj\b/i, 'Blackjack'], [/roulette/i, 'Roulette'],
  [/craps/i, 'Craps'], [/baccarat/i, 'Baccarat'],
]
const TOURNEY_RE = /tourn|\bmtt\b|\bsng\b|sit ?(n|&|and) ?go|\bspin|freeroll|satellite|bounty|\bko\b|\bpko\b/i

export function parseFormat(raw: string): { format: Format; game?: string } | null {
  const s = raw.trim()
  for (const [re, name] of TABLE_RE) if (re.test(s)) return { format: 'table_game', game: name }
  if (TOURNEY_RE.test(s)) return { format: 'tournament' }
  if (/^(cash|ring|cash game|ring game)s?$/i.test(s)) return { format: 'cash' }
  return null
}

/** One game name → canonical, or null if unrecognised. */
function canonicalGame(fragment: string): string | null {
  const f = fragment.trim().toLowerCase()
  if (f === '') return null
  for (const [re, name] of TABLE_RE) if (re.test(f)) return name
  if (/big ?o\b/.test(f)) return 'Big O'
  if (/plo ?5|5 ?card|five ?card|\bplo5\b/.test(f)) return 'PLO5'
  if (/\bplo\b|omaha|pot ?limit ?o/.test(f)) return 'PLO'
  if (/short ?deck|6\+|six ?plus/.test(f)) return 'Short Deck'
  if (/\bnl ?h[e]?\b|hold ?'?em|holdem|texas|^nl$|no ?limit/.test(f)) return 'NLH'
  if (/mixed|horse|8 ?game|dealer'?s? choice|rotation/.test(f)) return MIXED
  return null
}

/** "NLH/PLO", "PLO + NLH", "Hold'em" → canonical games. Unknown names are kept as typed. */
export function parseGames(raw: string): { games: string[]; known: boolean } {
  const parts = raw.split(/\s*(?:[/+&,]|\band\b)\s*/i).map((p) => p.trim()).filter(Boolean)
  const games: string[] = []
  let known = parts.length > 0
  for (const p of parts) {
    const g = canonicalGame(p)
    if (!g) known = false
    const name = g ?? p
    if (!games.includes(name)) games.push(name)
  }
  if (games.length > 1 && games.includes(MIXED)) return { games: [MIXED], known }
  return { games, known }
}

const STAKE_RE = /\$?(\d*\.?\d+)(?:\s*[/-]\s*\$?(\d*\.?\d+))+/g

function cleanStake(s: string): string {
  return s.split(/\s*[/-]\s*/).map((p) => String(Number(p.replace('$', '')))).join('/')
}

/** A stakes cell like "1/2", "$1-$2 PLO", "1/2 + 2/5", "Tournament", "Blackjack". */
export function parseStakesCell(raw: string): {
  stakes: string | null; format?: Format; games: string[]; leftover: string
} {
  const text = raw.trim()
  const fmt = parseFormat(text)
  if (fmt?.format === 'table_game') return { stakes: null, format: 'table_game', games: [fmt.game!], leftover: '' }
  const found = [...text.matchAll(STAKE_RE)].map((m) => cleanStake(m[0]))
  let rest = text.replace(STAKE_RE, ' ')
  const games: string[] = []
  for (const part of rest.split(/\s*(?:\+|\band\b|,)\s*/i)) {
    const g = canonicalGame(part)
    if (g && !games.includes(g)) games.push(g)
  }
  rest = rest
    .replace(/big ?o|5 ?card|\bplo5?\b|omaha|short ?deck|6\+|\bnl ?h?e?\b|\bpl\b|no ?limit|pot ?limit|hold ?'?em|holdem|mixed|cash|ring|tournament|\bmtt\b/gi, ' ')
    .replace(/[+,&]/g, ' ').replace(/\s+/g, ' ').trim()
  return { stakes: found.length ? found.join(' + ') : null, format: fmt?.format, games, leftover: rest }
}

// ---------- column guessing ----------

const norm = (h: string) => h.toLowerCase().replace(/[_\-.?#()]/g, ' ').replace(/\s+/g, ' ').trim()

const HEADER_HINTS: [Field, RegExp][] = [
  ['date', /\bdate\b|^day$|^played( on)?$|^when$/],
  ['start', /start|began|begin|time in|clock in|arriv/],
  ['end', /\bend\b|ended|finish|stop|time out|clock out|left/],
  ['duration', /duration|length|hours|^hrs?$|time played|minutes|^mins?$|played for|^time$/],
  ['buy_in', /buy ?in|^in$|invest|^cost|entry|re ?buy|add ?on|^fee|^spent$|^risked$/],
  ['cash_out', /cash ?out|^out$|cashed|payout|prize|returned|^end stack|^final stack|^took home$/],
  ['net', /^net|profit|result|^p ?l$|p ?& ?l|^won$|win ?loss|^winnings?$|^\+ ?\/ ?-$|^amount$|^total$/],
  ['venue', /venue|location|casino|^site|room|^place|club|where|^game type$|^house$/],
  ['online', /online|^live|setting|environment|in person/],
  ['format', /format|cash or|tourn|^type$|^session type$|^kind$/],
  ['game', /game|variant|variation|^type$|^category$/],
  ['stakes', /stake|blind|limit|level|^bb$/],
  ['currency', /currency|ccy|^curr$/],
  ['tags', /tag|label/],
  ['notes', /note|comment|memo|description|remark|detail/],
]

function headerFields(header: string): Field[] {
  const h = norm(header)
  return HEADER_HINTS.filter(([, re]) => re.test(h)).map(([f]) => f)
}

/** Fraction of non-blank values that look like the field. */
function valueFit(field: Field, values: string[], order: DateOrder): number {
  const vs = values.filter((v) => v.trim() !== '')
  if (vs.length === 0) return 0
  const frac = (pred: (v: string) => boolean) => vs.filter(pred).length / vs.length
  const isText = (v: string) => parseAmount(v) === null && parseDate(v, order) === null && parseTime(v) === null
  switch (field) {
    case 'date': return frac((v) => parseDate(v, order) !== null)
    case 'start': case 'end': return frac((v) => parseTime(v, order) !== null)
    case 'duration': return frac((v) => parseDuration(v) !== null || parseAmount(v) !== null)
    case 'buy_in': case 'cash_out': return frac((v) => (parseAmount(v) ?? -1) >= 0)
    case 'net': return frac((v) => parseAmount(v) !== null)
    case 'online': return frac((v) => parseOnline(v) !== null)
    case 'format': return frac((v) => parseFormat(v) !== null)
    case 'game': return frac((v) => parseGames(v).known)
    case 'stakes': return frac((v) => { const p = parseStakesCell(v); return p.stakes !== null || p.format !== undefined || p.games.length > 0 })
    case 'currency': return frac((v) => /^[A-Za-z]{3}$/.test(v.trim()) || /[€£]/.test(v))
    case 'venue': case 'tags': case 'notes': return frac(isText)
    case 'ignore': return 0
  }
}

/** A text column with repeating values is probably a venue. */
function looksLikeVenue(values: string[], order: DateOrder): boolean {
  const vs = values.filter((v) => v.trim() !== '')
  if (vs.length < 2 || valueFit('venue', vs, order) < 0.9) return false
  if (valueFit('game', vs, order) > 0.5 || valueFit('format', vs, order) > 0.5 || valueFit('online', vs, order) > 0.5) return false
  return new Set(vs.map((v) => v.toLowerCase())).size <= Math.max(1, vs.length * 0.6)
}

/** True when the first row looks like data rather than column names. */
export function looksHeaderless(first: string[]): boolean {
  return first.filter((c) => parseAmount(c) !== null || parseDate(c) !== null).length >= 2
}

/** Best guess of each column's field. Values must fit the type; headers break ties. */
export function guessMapping(headers: string[], rows: string[][]): Field[] {
  const sample = rows.slice(0, 200)
  const cols = headers.map((_, i) => sample.map((r) => r[i] ?? ''))
  const order = detectDateOrder(cols.flat()).order
  const candidates: { col: number; field: Field; score: number }[] = []
  headers.forEach((h, col) => {
    headerFields(h).forEach((field, rank) => {
      const fit = valueFit(field, cols[col], order)
      const free = field === 'notes' || field === 'tags' || field === 'venue'
      if (fit >= 0.6 || (free && cols[col].some((v) => v.trim() !== ''))) {
        candidates.push({ col, field, score: 10 - rank + fit * 5 })
      }
    })
  })
  candidates.sort((a, b) => b.score - a.score)
  const mapping: Field[] = headers.map(() => 'ignore')
  const taken = new Set<Field>()
  for (const c of candidates) {
    if (mapping[c.col] !== 'ignore' || (taken.has(c.field) && !MULTI.has(c.field))) continue
    mapping[c.col] = c.field
    taken.add(c.field)
  }
  // Headerless or oddly named columns: fall back to values alone for the essentials.
  if (!taken.has('date')) {
    const i = cols.findIndex((c, col) => mapping[col] === 'ignore' && valueFit('date', c, order) >= 0.9)
    if (i >= 0) { mapping[i] = 'date'; taken.add('date') }
  }
  if (!taken.has('venue')) {
    const i = cols.findIndex((c, col) => mapping[col] === 'ignore' && looksLikeVenue(c, order))
    if (i >= 0) { mapping[i] = 'venue'; taken.add('venue') }
  }
  if (!taken.has('stakes')) {
    const i = cols.findIndex((c, col) => mapping[col] === 'ignore' && valueFit('stakes', c, order) >= 0.8 && valueFit('net', c, order) < 0.5)
    if (i >= 0) mapping[i] = 'stakes'
  }
  return mapping
}

/** Duration column unit: header says so, else numbers above 24 are minutes. */
export function durationUnit(header: string, values: string[]): 'hours' | 'minutes' {
  const h = norm(header)
  if (/min/.test(h)) return 'minutes'
  if (/hour|hrs?\b/.test(h)) return 'hours'
  const nums = values.map((v) => v.trim()).filter((v) => /^\d+(\.\d+)?$/.test(v)).map(Number).sort((a, b) => a - b)
  return nums.length > 0 && nums[Math.floor(nums.length / 2)] > 24 ? 'minutes' : 'hours'
}

// ---------- row conversion ----------

export type ImportRow = Omit<SessionInput, 'venue_id'> & { start_at: string | null; end_at: string | null }

export interface ParsedRow {
  line: number // 1-based line in the file
  venueName: string
  input: ImportRow | null // null when the row has errors
  errors: string[]
  warnings: string[]
  duplicate: boolean
}

export interface ConvertOptions {
  dateOrder: DateOrder
  fallbackVenue: string
  defaultCurrency: string
  venues: Venue[]
  existing: Session[]
}

function localIso(date: string, min: number): string {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d, Math.floor(min / 60), min % 60).toISOString()
}

export const dupKey = (date: string, venue: string, net: number) => `${date}|${venue.trim().toLowerCase()}|${net.toFixed(2)}`

export function convertRows(
  headers: string[], rows: string[][], mapping: Field[], opts: ConvertOptions, firstLine = 2,
): ParsedRow[] {
  const cols = (f: Field) => mapping.flatMap((m, i) => (m === f ? [i] : []))
  const one = (f: Field) => cols(f)[0]
  const units = new Map(cols('duration').map((i) => [i, durationUnit(headers[i], rows.map((r) => r[i] ?? ''))]))
  const liveCol = new Map(cols('online').map((i) => { const h = norm(headers[i]); return [i, /live|in person/.test(h) && !/online/.test(h)] }))
  const venueByName = new Map(opts.venues.map((v) => [v.name.toLowerCase(), v]))
  const venueName = new Map(opts.venues.map((v) => [v.id, v.name]))
  const existing = new Set(
    opts.existing.filter((s) => s.net != null).map((s) => dupKey(s.date, venueName.get(s.venue_id) ?? '', s.net!)),
  )

  return rows.map((r, idx) => {
    const cell = (i: number | undefined) => (i === undefined ? '' : (r[i] ?? '').trim())
    const errors: string[] = []
    const warnings: string[] = []

    // When and how long
    const start = cell(one('start')) ? parseTime(cell(one('start')), opts.dateOrder) : null
    const end = cell(one('end')) ? parseTime(cell(one('end')), opts.dateOrder) : null
    if (cell(one('start')) && !start) warnings.push(`Couldn't read start time "${cell(one('start'))}"`)
    if (cell(one('end')) && !end) warnings.push(`Couldn't read end time "${cell(one('end'))}"`)
    let date = cell(one('date')) ? parseDate(cell(one('date')), opts.dateOrder) : null
    if (!date && cell(one('date'))) errors.push(`Couldn't read date "${cell(one('date'))}"`)
    date ??= start?.date ?? null
    if (!date && !cell(one('date'))) errors.push('No date')

    let duration: number | null = null
    const durI = one('duration')
    if (cell(durI)) {
      const raw = cell(durI)
      duration = /^\d+(\.\d+)?$/.test(raw) && units.get(durI!) === 'minutes' ? Math.round(Number(raw)) : parseDuration(raw)
      if (duration === null) warnings.push(`Couldn't read length "${raw}"`)
    }
    let start_at: string | null = null
    let end_at: string | null = null
    if (date && start) {
      start_at = localIso(start.date ?? date, start.min)
      if (end) {
        const endDate = end.date ?? (start.date ?? date)
        let endMs = new Date(localIso(endDate, end.min)).getTime()
        if (endMs < new Date(start_at).getTime()) endMs += 86_400_000 // past midnight
        end_at = new Date(endMs).toISOString()
        duration ??= Math.round((endMs - new Date(start_at).getTime()) / 60_000)
      }
    }
    if (duration !== null && duration > 72 * 60) warnings.push(`Length over 72h (${Math.round(duration / 60)}h)`)

    // Money
    const sum = (f: Field) => {
      let total: number | null = null
      for (const i of cols(f)) {
        const raw = cell(i)
        if (!raw) continue
        const v = parseAmount(raw)
        if (v === null) { warnings.push(`Couldn't read amount "${raw}"`); continue }
        total = Math.round(((total ?? 0) + v) * 100) / 100
      }
      return total
    }
    let buy_in = sum('buy_in')
    let cash_out = sum('cash_out')
    let net = sum('net')
    if (buy_in !== null && cash_out !== null) {
      const computed = Math.round((cash_out - buy_in) * 100) / 100
      if (net !== null && Math.abs(net - computed) > 0.005) warnings.push(`Net ${net} ≠ out − in (${computed}); used out − in`)
      net = computed
    } else if (net !== null && buy_in !== null) {
      cash_out = Math.round((buy_in + net) * 100) / 100
    } else if (net !== null && cash_out !== null) {
      buy_in = Math.round((cash_out - net) * 100) / 100
    }
    if (net === null) errors.push('No result (needs net, or buy-in and cash-out)')
    if ((buy_in ?? 0) < 0 || (cash_out ?? 0) < 0) {
      if (net !== null) { buy_in = null; cash_out = null; warnings.push('Negative buy-in/cash-out dropped; kept net') }
    }

    // Venue and live/online
    const vName = cell(one('venue')) || opts.fallbackVenue
    const known = venueByName.get(vName.toLowerCase())
    let is_online: boolean | null = null
    const onI = one('online')
    if (cell(onI)) {
      is_online = parseOnline(cell(onI), liveCol.get(onI!))
      if (is_online === null) warnings.push(`Couldn't read live/online "${cell(onI)}"`)
    }
    is_online ??= known?.is_online_default ?? false

    // Format, game, stakes
    const st = cell(one('stakes')) ? parseStakesCell(cell(one('stakes'))) : null
    let format: Format = st?.format ?? 'cash'
    let games = st?.games ?? []
    const fmtCell = cell(one('format'))
    if (fmtCell) {
      const f = parseFormat(fmtCell)
      if (f) { format = f.format; if (f.game) games = [f.game] } else warnings.push(`Couldn't read format "${fmtCell}"`)
    }
    const gameCell = cell(one('game'))
    if (gameCell) {
      const g = parseGames(gameCell)
      const tableGame = g.games.find((x) => TABLE_GAMES.includes(x))
      if (tableGame) { format = 'table_game'; games = [tableGame] }
      else if (format !== 'table_game') games = g.games
      const f = parseFormat(gameCell)
      if (f?.format === 'tournament') format = 'tournament'
    }
    if (format === 'table_game') {
      games = games.filter((g) => TABLE_GAMES.includes(g)).slice(0, 1)
      if (games.length === 0) errors.push('Table game without a recognised game')
    } else {
      games = games.filter((g) => !TABLE_GAMES.includes(g))
      if (games.length === 0) games = ['NLH']
    }
    const stakes = format === 'table_game' ? null : st?.stakes ?? null

    // Currency, tags, notes
    let currency = opts.defaultCurrency
    const curCell = cell(one('currency'))
    if (curCell) {
      const c = parseCurrency(curCell)
      if (c) currency = c; else warnings.push(`Couldn't read currency "${curCell}"`)
    } else {
      const moneyCells = [...cols('buy_in'), ...cols('cash_out'), ...cols('net')].map(cell).join(' ')
      if (moneyCells.includes('€')) currency = 'EUR'
      else if (moneyCells.includes('£')) currency = 'GBP'
    }
    const tags = [...new Set(cols('tags').flatMap((i) => cell(i).split(/[,;|]/)).map((t) => t.trim().toLowerCase()).filter(Boolean))]
    const notesParts = cols('notes').map(cell).filter(Boolean)
    if (st?.leftover) notesParts.push(st.leftover)
    const notes = notesParts.join(' · ') || null

    const duplicate = date !== null && net !== null && existing.has(dupKey(date, vName, net))
    const input: ImportRow | null = errors.length > 0 || !date || net === null ? null : {
      status: 'completed', date, start_at, end_at, duration_min: duration,
      is_online, format, games, stakes, big_blind: stakes ? bigBlindOf(stakes) : null,
      currency, buy_in, cash_out, net, tags, notes,
    }
    return { line: firstLine + idx, venueName: vName, input, errors, warnings, duplicate }
  })
}
