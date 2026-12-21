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
        className="mb-6 flex items-center gap-4 rounded-xl border border-line bg-surface p-4 active:bg-stone">
        <span className="grid size-11 shrink-0 place-items-center rounded-md bg-accent text-lg text-surface">▶</span>
        <span className="flex-1">
          <span className="block font-semibold">Start a live session</span>
          <span className="block text-sm text-muted">Track time as you play</span>
        </span>
        <span className="text-muted">›</span>
      </Link>
    )}
    <h2 className="mb-4 text-lg font-semibold">Or log a past session</h2>
    <SessionForm
      initial={defaultsFromLast(lastRealSession(sessions), venues)}
      submitLabel="Save session"
      onSubmit={async (input) => {
        const saved = await saveSession(input)
        navigate('/sessions', { state: { highlight: saved.id } })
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
