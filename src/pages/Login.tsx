import { useState, type FormEvent } from 'react'
import { inputClass } from '../components/styles'
import { errorInfo, log } from '../lib/log'
import { supabase } from '../lib/supabase'

// Email + password auth. Works with iOS password autofill / Face ID inside a home-screen app.
// Sign-up behaviour depends on Supabase's "Confirm email" setting:
//   off → signUp returns a session and the app opens immediately;
//   on  → Supabase emails a confirmation link; the user signs in after clicking it.

type Mode = 'signin' | 'signup'

export default function Login() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  function switchMode(m: Mode) {
    setMode(m)
    setError('')
    setNotice('')
    setConfirm('')
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setError('')
    setNotice('')

    if (mode === 'signup' && password !== confirm) {
      setError('Passwords don’t match')
      return
    }

    setBusy(true)
    if (mode === 'signin') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) {
        setError(error.message)
        log('warn', 'auth.signin_failed', { email: email.trim(), ...errorInfo(error) })
      } else {
        log('info', 'auth.signin', { email: email.trim() })
      }
      // On success, onAuthStateChange in AuthProvider swaps in the app.
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { emailRedirectTo: window.location.origin },
      })
      if (error) {
        setError(error.message)
        log('warn', 'auth.signup_failed', { email: email.trim(), ...errorInfo(error) })
      } else if (!data.session) {
        log('info', 'auth.signup_needs_confirmation', { email: email.trim() })
        // Email confirmation is required.
        setMode('signin')
        setPassword('')
        setConfirm('')
        setNotice(`Check ${email.trim()} for a confirmation link, then sign in here.`)
      } else {
        log('info', 'auth.signup', { email: email.trim() })
      }
    }
    setBusy(false)
  }

  const signup = mode === 'signup'

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <img src="/favicon.svg" alt="" className="mx-auto size-20" />
      <h1 className="mt-6 text-center text-3xl font-bold tracking-tight">Poker Tracker</h1>
      <p className="mt-2 text-center text-sm text-slate-400">{signup ? 'Create your account' : 'Sign in'}</p>

      <form onSubmit={submit} className="mt-8 space-y-3">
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
          minLength={signup ? 8 : undefined}
          autoComplete={signup ? 'new-password' : 'current-password'}
          placeholder={signup ? 'Password (8+ characters)' : 'Password'}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputClass}
        />
        {signup && (
          <input
            type="password"
            required
            autoComplete="new-password"
            placeholder="Confirm password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputClass}
          />
        )}
        <button type="submit" disabled={busy}
          className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 disabled:opacity-60">
          {busy ? (signup ? 'Creating…' : 'Signing in…') : signup ? 'Create account' : 'Sign in'}
        </button>
      </form>

      {error && <p className="mt-3 text-center text-sm text-red-400">{error}</p>}
      {notice && <p className="mt-3 rounded-xl bg-slate-900 p-3 text-center text-sm text-slate-300">{notice}</p>}

      <button
        type="button"
        onClick={() => switchMode(signup ? 'signin' : 'signup')}
        className="mt-6 text-center text-sm text-emerald-400"
      >
        {signup ? 'Already have an account? Sign in' : 'New here? Create an account'}
      </button>
    </div>
  )
}
