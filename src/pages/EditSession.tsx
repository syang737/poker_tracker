import { Link, Navigate, useNavigate, useParams } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import SessionForm from '../components/SessionForm'
import { useData } from '../lib/data-context'
import { parseDuration } from '../lib/parse'
import { formFromSession } from '../lib/sessionForm'
import type { SessionInput, SessionPatch } from '../lib/types'

function EditSessionForm({ id }: { id: string }) {
  const { sessions, saveSession, deleteSession } = useData()
  const navigate = useNavigate()
  const session = sessions.find((s) => s.id === id)

  if (!session)
    return (
      <p className="py-16 text-center text-slate-400">
        Session not found. <Link to="/sessions" className="text-emerald-400">Back to sessions</Link>
      </p>
    )

  if (session.status === 'active') return <Navigate to="/live" replace />

  // A live-tracked session stores start/end timestamps, which take precedence over duration_min.
  // If hours were edited, move end_at to match (or drop timestamps if hours were cleared).
  function withTimestamps(input: SessionInput): SessionInput & SessionPatch {
    const s = session!
    // Compare with the hours as displayed (rounded), so an untouched field never shifts end_at.
    if (!s.start_at || !s.end_at || input.duration_min === parseDuration(formFromSession(s).hours)) return input
    if (input.duration_min === null) return { ...input, start_at: null, end_at: null }
    const end = new Date(new Date(s.start_at).getTime() + (input.duration_min + s.break_min) * 60000)
    return { ...input, end_at: end.toISOString() }
  }

  async function onDelete() {
    if (!confirm('Delete this session? This can’t be undone.')) return
    await deleteSession(id)
    navigate('/sessions')
  }

  return (
    <>
      <SessionForm
        key={session.id}
        initial={formFromSession(session)}
        submitLabel="Save changes"
        onSubmit={async (input) => {
          await saveSession(withTimestamps(input), id)
          navigate(-1)
        }}
      />
      <button type="button" onClick={() => void onDelete()}
        className="mt-4 w-full rounded-xl border border-slate-800 py-3 font-medium text-red-400 active:bg-slate-900">
        Delete session
      </button>
    </>
  )
}

export default function EditSession() {
  const { id } = useParams()
  const navigate = useNavigate()
  return (
    <>
      <button onClick={() => navigate(-1)} className="mb-2 text-sm text-emerald-400">‹ Back</button>
      <PageHeader title="Edit session" />
      <DataGate>
        <EditSessionForm id={id!} />
      </DataGate>
    </>
  )
}
