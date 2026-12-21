import { NavLink, Outlet } from 'react-router'
import LiveBanner from './LiveBanner'

type Tab = { to: string; label: string; icon: string; primary?: boolean }

const tabs: Tab[] = [
  { to: '/', label: 'Dashboard', icon: 'M3 13h4v8H3zM10 8h4v13h-4zM17 3h4v18h-4z' },
  { to: '/sessions', label: 'Sessions', icon: 'M4 6h16M4 12h16M4 18h10' },
  { to: '/add', label: 'Add', icon: 'M12 5v14M5 12h14', primary: true },
  { to: '/insights', label: 'Insights', icon: 'M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z' },
  { to: '/settings', label: 'Settings', icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4' },
]

function Icon({ d, className }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={d} />
    </svg>
  )
}

export default function Layout() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col">
      <main className="flex-1 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28">
        <LiveBanner />
        <Outlet />
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-800 bg-slate-950/95 backdrop-blur
                      pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-3xl items-end justify-around">
          {tabs.map((t) => (
            <li key={t.to} className="flex-1">
              <NavLink
                to={t.to}
                end={t.to === '/'}
                className={({ isActive }) =>
                  `flex flex-col items-center gap-1 py-2 text-[11px] font-medium ${
                    isActive ? 'text-emerald-400' : 'text-slate-400'
                  }`
                }
              >
                {t.primary ? (
                  <span className="-mt-6 grid size-14 place-items-center rounded-full bg-emerald-500 text-slate-950 shadow-lg shadow-emerald-500/30">
                    <Icon d={t.icon} className="size-7" />
                  </span>
                ) : (
                  <Icon d={t.icon} className="size-6" />
                )}
                <span className={t.primary ? 'sr-only' : ''}>{t.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  )
}
