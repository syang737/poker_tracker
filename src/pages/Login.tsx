import { useState, type FormEvent } from 'react'
import { inputClass } from '../components/styles'
import { supabase } from '../lib/supabase'

// Email + password sign-in. Accounts are created in the Supabase dashboard
// (Authentication → Users → Add user), so there is no sign-up form here.
// Passwords also work with iOS autofill / Face ID inside a home-screen app.

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function signIn(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    setBusy(false)
    if (error) setError(error.message)
    // On success, onAuthStateChange in AuthProvider swaps in the app.
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <img src="/favicon.svg" alt="" className="mx-auto size-20" />
      <h1 className="mt-6 text-center text-3xl font-bold tracking-tight">Poker Tracker</h1>

      <form onSubmit={signIn} className="mt-8 space-y-3">
        <input
          type="email"
          required
          autoComplete="username"
          inputMode="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={inputClass}
        />
        <input
          type="password"
          required
          autoComplete="current-password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        <button type="submit" disabled={busy}
          className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 disabled:opacity-60">
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      {error && <p className="mt-3 text-center text-sm text-red-400">{error}</p>}
    </div>
  )
}
