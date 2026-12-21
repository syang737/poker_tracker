import { describe, expect, it } from 'vitest'
import { parseCsv } from './csv'
import {
  convertRows, detectDateOrder, guessMapping, looksHeaderless, parseAmount, parseDate, parseGames,
  parseOnline, parseStakesCell, parseTime, type ConvertOptions,
} from './csvImport'
import type { Session, Venue } from './types'

const opts = (over: Partial<ConvertOptions> = {}): ConvertOptions => ({
  dateOrder: 'mdy', fallbackVenue: 'Unknown', defaultCurrency: 'USD', venues: [], existing: [], ...over,
})

function load(csv: string, over: Partial<ConvertOptions> = {}) {
  const [headers, ...rows] = parseCsv(csv)
  const mapping = guessMapping(headers, rows)
  return { mapping, rows: convertRows(headers, rows, mapping, opts(over)) }
}

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, CRLF, BOM and blank lines', () => {
    expect(parseCsv('\uFEFFa,b\r\n"x, y","say ""hi"""\r\n\r\n1,2')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['1', '2']])
  })
  it('sniffs semicolons and tabs', () => {
    expect(parseCsv('a;b\n1,5;2')).toEqual([['a', 'b'], ['1,5', '2']])
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']])
  })
  it('keeps newlines inside quotes', () => {
    expect(parseCsv('n\n"line1\nline2"')).toEqual([['n'], ['line1\nline2']])
  })
})

describe('value parsers', () => {
  it('parses amounts in many shapes', () => {
    expect(parseAmount('$1,234.50')).toBe(1234.5)
    expect(parseAmount('(200)')).toBe(-200)
    expect(parseAmount('-$75')).toBe(-75)
    expect(parseAmount('+300')).toBe(300)
    expect(parseAmount('€1.234,50')).toBe(1234.5)
    expect(parseAmount('12,5')).toBe(12.5)
    expect(parseAmount('200 USD')).toBe(200)
    expect(parseAmount('−40')).toBe(-40)
    expect(parseAmount('')).toBeNull()
    expect(parseAmount('n/a')).toBeNull()
  })
  it('parses dates', () => {
    expect(parseDate('2024-03-05')).toBe('2024-03-05')
    expect(parseDate('3/5/2024')).toBe('2024-03-05')
    expect(parseDate('3/5/24', 'dmy')).toBe('2024-05-03')
    expect(parseDate('Mar 5, 2024')).toBe('2024-03-05')
    expect(parseDate('Tue, 5 March 2024')).toBe('2024-03-05')
    expect(parseDate('2/30/2024')).toBeNull()
    expect(parseDate('Tufts')).toBeNull()
  })
  it('detects day-first dates', () => {
    expect(detectDateOrder(['03/05/2024', '25/05/2024'])).toEqual({ order: 'dmy', ambiguous: false })
    expect(detectDateOrder(['03/05/2024', '05/25/2024'])).toEqual({ order: 'mdy', ambiguous: false })
    expect(detectDateOrder(['03/05/2024'])).toEqual({ order: 'mdy', ambiguous: true })
    expect(detectDateOrder(['2024-03-05'])).toEqual({ order: 'mdy', ambiguous: false })
  })
  it('parses times with or without a date', () => {
    expect(parseTime('19:30')).toEqual({ date: null, min: 1170 })
    expect(parseTime('7:30 PM')).toEqual({ date: null, min: 1170 })
    expect(parseTime('7pm')).toEqual({ date: null, min: 1140 })
    expect(parseTime('12am')).toEqual({ date: null, min: 0 })
    expect(parseTime('2024-03-05 19:30:00')).toEqual({ date: '2024-03-05', min: 1170 })
    expect(parseTime('3/5/2024 7:30 PM')).toEqual({ date: '2024-03-05', min: 1170 })
    expect(parseTime('4.5')).toBeNull()
  })
  it('reads live/online, honouring "Live?" columns', () => {
    expect(parseOnline('Online')).toBe(true)
    expect(parseOnline('live')).toBe(false)
    expect(parseOnline('yes')).toBe(true)
    expect(parseOnline('yes', true)).toBe(false)
  })
  it('normalises game names', () => {
    expect(parseGames("No Limit Hold'em").games).toEqual(['NLH'])
    expect(parseGames('NLH/PLO')).toEqual({ games: ['NLH', 'PLO'], known: true })
    expect(parseGames('Omaha 5 card').games).toEqual(['PLO5'])
    expect(parseGames('Stud')).toEqual({ games: ['Stud'], known: false })
  })
  it('splits stakes cells into stakes, game and format', () => {
    expect(parseStakesCell('$1-$2 PLO')).toMatchObject({ stakes: '1/2', games: ['PLO'] })
    expect(parseStakesCell('.5/1')).toMatchObject({ stakes: '0.5/1' })
    expect(parseStakesCell('1/2 + 2/5')).toMatchObject({ stakes: '1/2 + 2/5' })
    expect(parseStakesCell('Blackjack')).toMatchObject({ format: 'table_game', games: ['Blackjack'] })
    expect(parseStakesCell('Bounty Tournament')).toMatchObject({ format: 'tournament', stakes: null })
    expect(parseStakesCell('1/2 late night')).toMatchObject({ stakes: '1/2', leftover: 'late night' })
  })
  it('spots a headerless file', () => {
    expect(looksHeaderless(['2024-01-05', 'Aria', '200', '450'])).toBe(true)
    expect(looksHeaderless(['Date', 'Venue', 'In', 'Out'])).toBe(false)
  })
})

describe('guessMapping + convertRows', () => {
  it('reads the original sheet layout ("Game Type" holds venues)', () => {
    const { mapping, rows } = load(
      'Date,Game Type,Stake,In,Out,Net,Notes\n' +
      '1/5/2024,Tufts,1/2 PLO,200,450,250,\n' +
      '1/12/2024,Tufts,.5/1,100,40,-60,tilted\n' +
      '1/20/2024,Aria,Blackjack,,,-100,\n' +
      '2/1/2024,Aria,Tournament,150,0,-150,',
    )
    expect(mapping).toEqual(['date', 'venue', 'stakes', 'buy_in', 'cash_out', 'net', 'notes'])
    expect(rows.every((r) => r.errors.length === 0)).toBe(true)
    expect(rows[0].input).toMatchObject({ date: '2024-01-05', format: 'cash', games: ['PLO'], stakes: '1/2', big_blind: 2, net: 250 })
    expect(rows[0].venueName).toBe('Tufts')
    expect(rows[1].input).toMatchObject({ stakes: '0.5/1', games: ['NLH'], notes: 'tilted' })
    expect(rows[2].input).toMatchObject({ format: 'table_game', games: ['Blackjack'], stakes: null, net: -100 })
    expect(rows[3].input).toMatchObject({ format: 'tournament', net: -150 })
  })

  it('reads a typical tracker export with times, type and profit', () => {
    const { mapping, rows } = load(
      'Session Date,Start Time,End Time,Location,Game,Stakes,Buy-in,Rebuys,Cash Out,Profit,Live/Online,Tags\n' +
      '2024-03-05,7:30 PM,1:15 AM,Bellagio,NL Holdem,$2/$5,500,300,1500,700,Live,"deep, fun"\n' +
      '2024-03-07,20:00,22:30,PokerStars,PLO,0.25/0.5,50,,20,-30,Online,',
    )
    expect(mapping).toEqual(['date', 'start', 'end', 'venue', 'game', 'stakes', 'buy_in', 'buy_in', 'cash_out', 'net', 'online', 'tags'])
    expect(rows[0].input).toMatchObject({
      buy_in: 800, cash_out: 1500, net: 700, duration_min: 345, is_online: false, games: ['NLH'], stakes: '2/5', tags: ['deep', 'fun'],
    })
    expect(new Date(rows[0].input!.end_at!).getTime() - new Date(rows[0].input!.start_at!).getTime()).toBe(345 * 60_000)
    expect(rows[1].input).toMatchObject({ is_online: true, duration_min: 150, games: ['PLO'] })
  })

  it('reads day-first semicolon files with European amounts and minutes', () => {
    const [headers, ...data] = parseCsv('Datum;Casino;Minutes;Result\n25/05/2024;Casino Wien;240;-50,50\n03/06/2024;Casino Wien;90;€120,00')
    const mapping = guessMapping(headers, data)
    expect(mapping).toEqual(['date', 'venue', 'duration', 'net'])
    const rows = convertRows(headers, data, mapping, opts({ dateOrder: detectDateOrder(data.map((r) => r[0])).order }))
    expect(rows[0].input).toMatchObject({ date: '2024-05-25', duration_min: 240, net: -50.5 })
    expect(rows[1].input).toMatchObject({ date: '2024-06-03', duration_min: 90, net: 120, currency: 'EUR' })
  })

  it('treats bare numbers as hours unless they look like minutes', () => {
    const { rows } = load('Date,Hours,Net\n2024-01-01,4.5,10\n2024-01-02,3,10')
    expect(rows.map((r) => r.input?.duration_min)).toEqual([270, 180])
  })

  it('fills the missing side of in/out from net, and prefers in/out over a mismatched net', () => {
    const { rows } = load('Date,Buy In,Net\n2024-01-01,200,-50')
    expect(rows[0].input).toMatchObject({ buy_in: 200, cash_out: 150, net: -50 })
    const b = load('Date,In,Out,Net\n2024-01-01,200,300,90')
    expect(b.rows[0].input?.net).toBe(100)
    expect(b.rows[0].warnings[0]).toMatch(/used out − in/)
  })

  it('flags rows without a date or result, and uses the fallback venue', () => {
    const { rows } = load('Date,Notes,Net\n,x,10\n2024-01-01,y,\n2024-01-02,z,5')
    expect(rows[0].errors).toContain('No date')
    expect(rows[1].errors[0]).toMatch(/No result/)
    expect(rows[2].input).not.toBeNull()
    expect(rows[2].venueName).toBe('Unknown')
    expect(rows.map((r) => r.line)).toEqual([2, 3, 4])
  })

  it('marks likely duplicates of existing sessions and uses known venues\' online default', () => {
    const venues = [{ id: 'v1', name: 'PokerNow', is_online_default: true } as Venue]
    const existing = [{ date: '2024-01-01', venue_id: 'v1', net: 25 } as Session]
    const { rows } = load('Date,Site,Net\n2024-01-01,pokernow,25\n2024-01-01,pokernow,30', { venues, existing })
    expect(rows.map((r) => r.duplicate)).toEqual([true, false])
    expect(rows[1].input?.is_online).toBe(true)
  })
})
