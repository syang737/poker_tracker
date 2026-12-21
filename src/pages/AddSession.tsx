import { useNavigate } from 'react-router'
import DataGate from '../components/DataGate'
import PageHeader from '../components/PageHeader'
import SessionForm from '../components/SessionForm'
import { useData } from '../lib/data-context'
import { lastRealSession } from '../lib/sessions'
import { defaultsFromLast } from '../lib/sessionForm'

function AddSessionForm() {
  const { sessions, venues, saveSession } = useData()
  const navigate = useNavigate()
  return (
    <SessionForm
      initial={defaultsFromLast(lastRealSession(sessions), venues)}
      submitLabel="Save session"
      onSubmit={async (input) => {
        await saveSession(input)
        navigate('/sessions')
      }}
    />
  )
}

export default function AddSession() {
  return (
    <>
      <PageHeader title="Log a session" />
      <DataGate>
        <AddSessionForm />
      </DataGate>
    </>
  )
}
