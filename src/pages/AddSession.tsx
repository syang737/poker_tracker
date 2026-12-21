import { Link, useNavigate } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import SessionForm from '../components/SessionForm'
import { useData } from '../lib/data-context'
import { lastRealSession } from '../lib/sessions'
import { defaultsFromLast } from '../lib/sessionForm'

function AddSessionForm() {
  const { sessions, venues, saveSession, active } = useData()
  const navigate = useNavigate()
  return (
    <>
    {!active && (
      <Link to="/live"
        className="mb-6 flex items-center gap-4 rounded-2xl border border-emerald-800 bg-emerald-950/50 p-4 active:bg-emerald-900/50">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-emerald-500 text-lg text-slate-950">▶</span>
        <span className="flex-1">
          <span className="block font-semibold">Start a live session</span>
          <span className="block text-sm text-slate-400">Track time as you play</span>
        </span>
        <span className="text-emerald-400">›</span>
      </Link>
    )}
    <h2 className="mb-4 text-lg font-semibold">Or log a past session</h2>
    <SessionForm
      initial={defaultsFromLast(lastRealSession(sessions), venues)}
      submitLabel="Save session"
      onSubmit={async (input) => {
        await saveSession(input)
        navigate('/sessions')
      }}
    />
    </>
  )
}

export default function AddSession() {
  return (
    <>
      <PageHeader title="Add session" />
      <DataGate>
        <AddSessionForm />
      </DataGate>
    </>
  )
}
