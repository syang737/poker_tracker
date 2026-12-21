import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'

// Sign-in uses an emailed one-time code rather than a magic link: on iOS a home-screen
// app has separate storage from Safari, so a link opened from Mail would sign in Safari,
// not the installed app.

const inputClass =
  'w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-base ' +
  'placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none'
const buttonClass = 'w-full rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 disabled:opacity-60'

export default function Login() {
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function sendCode(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim() })
    setBusy(false)
    if (error) setError(error.message)
    else setStep('code')
  }

  async function verifyCode(e: FormEvent) {
    e.preventDefault()
    if (!supabase) return
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' })
    setBusy(false)
    if (error) setError(error.message)
    // On success, onAuthStateChange in AuthProvider swaps in the app.
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <img src="/favicon.svg" alt="" className="mx-auto size-20" />
      <h1 className="mt-6 text-center text-3xl font-bold tracking-tight">Poker Tracker</h1>

      {step === 'email' ? (
        <form onSubmit={sendCode} className="mt-8 space-y-3">
          <input
            type="email"
            required
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={inputClass}
          />
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? 'Sending…' : 'Email me a code'}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyCode} className="mt-8 space-y-3">
          <p className="text-center text-sm text-slate-400">
            Enter the code sent to <span className="text-slate-200">{email}</span>
          </p>
          <input
            required
            autoFocus
            autoComplete="one-time-code"
            inputMode="numeric"
            pattern="[0-9]{6,10}"
            placeholder="123456"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
            className={`${inputClass} text-center text-2xl tracking-[0.4em]`}
          />
          <button type="submit" disabled={busy} className={buttonClass}>
            {busy ? 'Verifying…' : 'Sign in'}
          </button>
          <button
            type="button"
            onClick={() => { setStep('email'); setCode(''); setError('') }}
            className="w-full py-2 text-sm text-slate-400"
          >
            Use a different email
          </button>
        </form>
      )}
      {error && <p className="mt-3 text-center text-sm text-red-400">{error}</p>}
    </div>
  )
}
