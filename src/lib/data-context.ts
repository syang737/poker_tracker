import { createContext, useContext } from 'react'
import type { ImportRow } from './csvImport'
import type { Session, SessionInput, SessionPatch, Venue, VenueKind } from './types'

export interface VenuePatch {
  name?: string
  kind?: VenueKind
  is_online_default?: boolean
  archived?: boolean
}

export interface UserSettings {
  currency: string
}

export interface DataState {
  venues: Venue[]
  /** All sessions, newest first (includes a live one, if any). */
  sessions: Session[]
  /** The in-progress live session, if any. */
  active: Session | null
  settings: UserSettings
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>
  loading: boolean
  error: string | null
  refresh: () => Promise<void>
  saveSession: (input: SessionInput | (SessionInput & SessionPatch), id?: string) => Promise<Session>
  patchSession: (id: string, patch: SessionPatch) => Promise<Session>
  deleteSession: (id: string) => Promise<void>
  createVenue: (name: string, kind: VenueKind, isOnline: boolean) => Promise<Venue>
  updateVenue: (id: string, patch: VenuePatch) => Promise<void>
  /** Move every session from `fromId` to `intoId`, then delete `fromId`. */
  mergeVenue: (fromId: string, intoId: string) => Promise<void>
  renameStakes: (from: string, to: string, currency: string) => Promise<void>
  /** Create missing venues (by name), then insert all rows in one request. Returns rows inserted. */
  importSessions: (rows: { venueName: string; input: ImportRow }[]) => Promise<number>
}

export const DataContext = createContext<DataState | null>(null)

export function useData(): DataState {
  const ctx = useContext(DataContext)
  if (!ctx) throw new Error('useData must be used inside <DataProvider>')
  return ctx
}
