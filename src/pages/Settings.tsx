import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/auth-context'
import { supabase } from '../lib/supabase'

export default function Settings() {
  const { session } = useAuth()
  return (
    <>
      <PageHeader title="Settings" />
      <section className="rounded-2xl bg-slate-900 p-4">
        <p className="text-sm text-slate-400">Signed in as</p>
        <p className="mt-0.5 font-medium break-all">{session?.user.email}</p>
        <button
          onClick={() => supabase?.auth.signOut()}
          className="mt-4 w-full rounded-xl border border-slate-700 py-3 font-medium text-red-400 active:bg-slate-800"
        >
          Sign out
        </button>
      </section>
    </>
  )
}
