export type Format = 'cash' | 'tournament' | 'table_game'
export type VenueKind = 'casino' | 'home' | 'online_site' | 'club'

export interface Venue {
  id: string
  name: string
  kind: VenueKind
  is_online_default: boolean
  location: string | null
  archived: boolean
}

export interface Session {
  id: string
  status: 'active' | 'completed'
  date: string // YYYY-MM-DD
  start_at: string | null
  end_at: string | null
  duration_min: number | null
  break_min: number
  paused_at: string | null
  venue_id: string
  is_online: boolean
  format: Format
  games: string[]
  stakes: string | null
  big_blind: number | null
  currency: string
  buy_in: number | null
  cash_out: number | null
  net: number | null
  tags: string[]
  notes: string | null
  created_at: string
}

/** Columns the app writes. user_id is filled by the database default. */
export type SessionInput = Omit<Session, 'id' | 'created_at' | 'start_at' | 'end_at' | 'break_min' | 'paused_at'>

/** Partial update for any writable column. */
export type SessionPatch = Partial<Omit<Session, 'id' | 'created_at'>>

export const POKER_GAMES = ['NLH', 'PLO', 'PLO5', 'Big O', 'Short Deck', 'Mixed']
export const TABLE_GAMES = ['Blackjack', 'Roulette', 'Craps', 'Pai Gow', 'Baccarat']

export const FORMAT_LABELS: Record<Format, string> = {
  cash: 'Cash',
  tournament: 'Tourney',
  table_game: 'Table game',
}

export const KIND_LABELS: Record<VenueKind, string> = {
  casino: 'Casino',
  home: 'Home game',
  club: 'Club',
  online_site: 'Online site',
}
