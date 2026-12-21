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
  if (loading) return <p className="py-16 text-center text-muted">Loading…</p>
  if (error)
    return (
      <div className="mx-auto max-w-sm rounded-xl border border-loss/30 bg-loss/5 p-5 text-center">
        <p className="font-semibold text-loss">Couldn't load your data</p>
        <p className="mt-2 text-sm break-words text-ink">{error}</p>
        <button onClick={() => void retry()} disabled={retrying}
          className="mt-4 rounded border border-line px-5 py-2 font-medium active:bg-stone disabled:opacity-60">
          {retrying ? 'Retrying…' : 'Retry'}
        </button>
      </div>
    )
  return <>{children}</>
}
