import { createContext, useContext } from 'react'
import type { Session, SessionInput, Venue, VenueKind } from './types'

export interface VenuePatch {
  name?: string
  kind?: VenueKind
  is_online_default?: boolean
  archived?: boolean
}

export interface DataState {
  venues: Venue[]
  /** All sessions, newest first. */
  sessions: Session[]
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  saveSession: (input: SessionInput, id?: string) => Promise<Session>
  deleteSession: (id: string) => Promise<void>
  createVenue: (name: string, kind: VenueKind, isOnline: boolean) => Promise<Venue>
  updateVenue: (id: string, patch: VenuePatch) => Promise<void>
  /** Move every session from `fromId` to `intoId`, then delete `fromId`. */
  mergeVenue: (fromId: string, intoId: string) => Promise<void>
  renameStakes: (from: string, to: string) => Promise<void>
}

export const DataContext = createContext<DataState | null>(null)

export function useData(): DataState {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}
