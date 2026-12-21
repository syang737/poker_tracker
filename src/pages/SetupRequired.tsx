export default function SetupRequired() {
  return (
    <div className="mx-auto max-w-md px-6 py-16">
      <h1 className="text-2xl font-bold">Supabase not configured</h1>
      <p className="mt-3 text-slate-400">
        Set <code className="text-emerald-400">VITE_SUPABASE_URL</code> and{' '}
        <code className="text-emerald-400">VITE_SUPABASE_ANON_KEY</code> (see <code>.env.example</code> and the
        README), then reload.
      </p>
    </div>
  )
}
