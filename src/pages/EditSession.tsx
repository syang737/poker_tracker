import { Link, useNavigate, useParams } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import SessionForm from '../components/SessionForm'
import { useData } from '../lib/data-context'
import { formFromSession } from '../lib/sessionForm'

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
          await saveSession(input, id)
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
