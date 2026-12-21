import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { useAuth } from '../lib/auth-context'
import { finishOnboarding } from '../lib/onboarding'

function Choice({ title, body, onClick, primary, icon }: { title: string; body: string; onClick: () => void; primary?: boolean; icon: ReactNode }) {
  return (
    <button type="button" onClick={onClick}
      className="flex w-full items-center gap-4 rounded-xl border border-line bg-surface p-4 text-left hover:border-axis active:bg-stone">
      <span className={`grid size-11 shrink-0 place-items-center rounded-md ${primary ? 'bg-accent text-paper' : 'bg-stone text-ink'}`}>{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-medium">{title}</span>
        <span className="block text-sm text-muted">{body}</span>
      </span>
      <span className="text-muted" aria-hidden>›</span>
    </button>
  )
}

const svg = (d: string) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-5" aria-hidden>
    <path d={d} />
  </svg>
)

/** First-run screen for an empty account: bring history over, or start fresh. */
export default function Welcome() {
  const navigate = useNavigate()
  const userId = useAuth().session?.user.id
  const go = (to: string, done = true) => {
    if (done) finishOnboarding(userId)
    navigate(to, { replace: true })
  }
  return (
    <div className="mx-auto flex min-h-dvh max-w-md animate-page flex-col justify-center px-6 py-[max(2rem,env(safe-area-inset-top))]">
      <img src="/favicon.svg" alt="" className="mb-8 size-12 rounded-lg" />
      <h1 className="text-2xl font-semibold tracking-tight">Welcome</h1>
      <p className="mt-2 text-muted">Track every session and see where you actually win. Start by bringing your history over, or log as you go.</p>
      <div className="mt-8 space-y-3">
        <Choice primary title="Import past sessions" body="A CSV from Google Sheets, Excel or another tracker"
          icon={svg('M12 4v11M7 10l5 5 5-5M5 20h14')} onClick={() => go('/welcome/import', false)} />
        <Choice title="Start fresh" body="Log a past session or start a live one"
          icon={svg('M12 5v14M5 12h14')} onClick={() => go('/add')} />
      </div>
      <button type="button" onClick={() => go('/')} className="mt-6 self-center text-sm text-muted">Skip for now</button>
      <p className="mt-10 text-center text-xs text-muted">You can import any time from Settings.</p>
    </div>
  )
}
