import type { ReactNode } from 'react'
import { Link } from 'react-router'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/auth-context'
import { useData } from '../lib/data-context'
import { friendlyError } from '../lib/errors'
import { currencySymbol, plural, SUPPORTED_CURRENCIES } from '../lib/format'
import { supabase } from '../lib/supabase'
import { useState } from 'react'

function Row({ to, title, subtitle, detail, children }: { to?: string; title: string; subtitle?: string; detail?: string; children?: ReactNode }) {
  const inner = (
    <>
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        {subtitle && <span className="block text-xs text-slate-500">{subtitle}</span>}
      </span>
      {detail && <span className="text-sm text-slate-400">{detail}</span>}
      {children}
      {to && <span className="text-slate-500">›</span>}
    </>
  )
  const cls = 'flex min-h-14 items-center gap-3 px-4 py-3'
  return to ? <Link to={to} className={`${cls} active:bg-slate-800`}>{inner}</Link> : <div className={cls}>{inner}</div>
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-slate-400 uppercase">{title}</h2>
      <div className="divide-y divide-slate-800 rounded-2xl bg-slate-900">{children}</div>
    </section>
  )
}

function CurrencySelect() {
  const { settings, updateSettings, loading } = useData()
  const [error, setError] = useState('')
  const options = SUPPORTED_CURRENCIES.includes(settings.currency) ? SUPPORTED_CURRENCIES : [settings.currency, ...SUPPORTED_CURRENCIES]
  return (
    <>
      <select
        aria-label="Currency"
        disabled={loading}
        value={settings.currency}
        onChange={(e) => updateSettings({ currency: e.target.value }).catch((err) => setError(friendlyError(err)))}
        className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-sm"
      >
        {options.map((c) => <option key={c} value={c}>{c} ({currencySymbol(c)})</option>)}
      </select>
      {error && <p className="w-full text-sm text-red-400">{error}</p>}
    </>
  )
}

export default function Settings() {
  const { session } = useAuth()
  const { venues, sessions } = useData()
  const stakeCount = new Set(sessions.filter((s) => s.stakes).map((s) => `${s.currency}|${s.stakes}`)).size
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" />
      <Group title="Data">
        <Row to="/settings/venues" title="My venues" detail={plural(venues.length, 'venue')} />
        <Row to="/settings/stakes" title="My stakes" detail={plural(stakeCount, 'stake')} />
      </Group>
      <Group title="Preferences">
        <Row title="Default currency" subtitle="Used for new sessions"><CurrencySelect /></Row>
      </Group>
      <Group title="Account">
        <Row title="Email" detail={session?.user.email ?? ''} />
        <button onClick={() => supabase?.auth.signOut()}
          className="flex min-h-14 w-full items-center px-4 font-medium text-red-400 active:bg-slate-800">
          Sign out
        </button>
      </Group>
    </div>
  )
}
