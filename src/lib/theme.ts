// Light / dark / follow-the-system. The choice lives in localStorage; index.html applies it
// before first paint (no flash), and this module keeps it in sync afterwards.
import { useSyncExternalStore } from 'react'

export type ThemePref = 'system' | 'light' | 'dark'
export type Theme = 'light' | 'dark'

const KEY = 'poker.theme'
const META = { light: '#f4f1ea', dark: '#161513' }
const listeners = new Set<() => void>()
const darkQuery = () => window.matchMedia('(prefers-color-scheme: dark)')

export function getThemePref(): ThemePref {
  const v = localStorage.getItem(KEY)
  return v === 'light' || v === 'dark' ? v : 'system'
}

export const resolveTheme = (p: ThemePref): Theme => (p === 'system' ? (darkQuery().matches ? 'dark' : 'light') : p)

function apply() {
  const theme = resolveTheme(getThemePref())
  document.documentElement.classList.toggle('dark', theme === 'dark')
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META[theme])
  listeners.forEach((l) => l())
}

export function setThemePref(p: ThemePref): void {
  if (p === 'system') localStorage.removeItem(KEY)
  else localStorage.setItem(KEY, p)
  apply()
}

/** Call once at startup: applies the theme and follows OS changes while on "system". */
export function initTheme(): void {
  apply()
  darkQuery().addEventListener('change', () => getThemePref() === 'system' && apply())
}

const subscribe = (cb: () => void) => {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export const useThemePref = () => useSyncExternalStore(subscribe, getThemePref, () => 'system' as ThemePref)
export const useTheme = () => useSyncExternalStore(subscribe, () => resolveTheme(getThemePref()), () => 'light' as Theme)
