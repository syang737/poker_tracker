import type { ReactNode } from 'react'
import { Link } from 'react-router'
import PageHeader from '../components/PageHeader'
import { useAuth } from '../lib/auth-context'
import { useData } from '../lib/data-context'
import { friendlyError } from '../lib/errors'
import { currencyOptions, plural } from '../lib/format'
import Picker from '../components/Picker'
import { setThemePref, useThemePref, type ThemePref } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { useState } from 'react'

function Row({ to, title, subtitle, detail, children }: { to?: string; title: string; subtitle?: string; detail?: string; children?: ReactNode }) {
  const inner = (
    <>
      <span className="flex-1">
        <span className="block font-medium">{title}</span>
        {subtitle && <span className="block text-xs text-muted">{subtitle}</span>}
      </span>
      {detail && <span className="text-sm text-muted">{detail}</span>}
      {children}
      {to && <span className="text-muted">›</span>}
    </>
  )
  const cls = 'flex min-h-14 items-center gap-3 px-4 py-3'
  return to ? <Link to={to} className={`${cls} active:bg-stone`}>{inner}</Link> : <div className={cls}>{inner}</div>
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-muted uppercase">{title}</h2>
      <div className="divide-y divide-line rounded-xl border border-line bg-surface">{children}</div>
    </section>
  )
}

function CurrencySelect() {
  const { settings, updateSettings, loading } = useData()
  const [error, setError] = useState('')
  return (
    <>
      {!loading && (
        <Picker label="Default currency" variant="compact" value={settings.currency} options={currencyOptions(settings.currency)}
          onChange={(currency) => updateSettings({ currency }).catch((err) => setError(friendlyError(err)))} />
      )}
      {error && <p className="w-full text-sm text-loss">{error}</p>}
    </>
  )
}

function ThemeSelect() {
  const pref = useThemePref()
  return (
    <Picker<ThemePref> label="Appearance" variant="compact" value={pref} onChange={setThemePref}
      options={[{ value: 'system', label: 'System' }, { value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }]} />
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
        <Row to="/settings/import" title="Import CSV" subtitle="Sessions from a spreadsheet or another tracker" />
      </Group>
      <Group title="Preferences">
        <Row title="Default currency" subtitle="Used for new sessions"><CurrencySelect /></Row>
        <Row title="Appearance"><ThemeSelect /></Row>
      </Group>
      <Group title="Account">
        <Row title="Email" detail={session?.user.email ?? ''} />
        <button onClick={() => supabase?.auth.signOut()}
          className="flex min-h-14 w-full items-center px-4 font-medium text-loss active:bg-stone">
          Sign out
        </button>
      </Group>
    </div>
  )
}
