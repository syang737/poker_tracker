// Which way a screen should slide in, from the tab order and path depth.
const TABS = ['/', '/sessions', '/add', '/insights', '/settings']

function tabIndex(path: string): number {
  if (path === '/live') return TABS.indexOf('/add') // live is part of the + flow
  let best = 0
  TABS.forEach((t, i) => { if (t !== '/' && (path === t || path.startsWith(`${t}/`))) best = i })
  return best
}

const depth = (path: string) => path.split('/').filter(Boolean).length

/** 1 = slide in from the right (forward), -1 = from the left (back), 0 = no slide. */
export function slideDirection(from: string, to: string): -1 | 0 | 1 {
  if (from === to) return 0
  const a = tabIndex(from)
  const b = tabIndex(to)
  if (a !== b) return b > a ? 1 : -1
  return depth(to) >= depth(from) ? 1 : -1
}
