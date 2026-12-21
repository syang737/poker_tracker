import { useState, type ReactNode } from 'react'
import { useData } from '../lib/data-context'

/** Shows a loader on first load and a retry on error, so pages can assume data is present. */
export default function DataGate({ children }: { children: ReactNode }) {
  const { loading, error, refresh } = useData()
  const [retrying, setRetrying] = useState(false)
  const retry = async () => {
    setRetrying(true)
    await refresh()
    setRetrying(false)
  }
  if (loading) return <p className="py-16 text-center text-slate-500">Loading…</p>
  if (error)
    return (
      <div className="mx-auto max-w-sm rounded-2xl border border-red-900/60 bg-red-950/30 p-5 text-center">
        <p className="font-semibold text-red-300">Couldn't load your data</p>
        <p className="mt-2 text-sm break-words text-slate-300">{error}</p>
        <button onClick={() => void retry()} disabled={retrying}
          className="mt-4 rounded-xl border border-slate-700 px-5 py-2 font-medium active:bg-slate-800 disabled:opacity-60">
          {retrying ? 'Retrying…' : 'Retry'}
        </button>
      </div>
    )
  return <>{children}</>
}
