import type { ReactNode } from 'react'
import { useData } from '../lib/data-context'

/** Shows a loader on first load and a retry on error, so pages can assume data is present. */
export default function DataGate({ children }: { children: ReactNode }) {
  const { loading, error, refresh } = useData()
  if (loading) return <p className="py-16 text-center text-slate-500">Loading…</p>
  if (error)
    return (
      <div className="py-16 text-center">
        <p className="text-red-400">Couldn't load your data: {error}</p>
        <button onClick={() => void refresh()} className="mt-4 rounded-xl border border-slate-700 px-4 py-2">
          Retry
        </button>
      </div>
    )
  return <>{children}</>
}
