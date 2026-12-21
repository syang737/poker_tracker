// Client logger. Always logs to the browser console; in production also ships the event to
// /api/log (a Vercel Function) so it shows up in Vercel's Logs tab.
// Never pass passwords, tokens or full session objects.

type Level = 'info' | 'warn' | 'error'

export function log(level: Level, event: string, data: Record<string, unknown> = {}): void {
  const entry = { level, event, ...data, path: location.pathname, at: new Date().toISOString() }
  console[level](`[${event}]`, data)
  if (!import.meta.env.PROD) return
  try {
    const body = JSON.stringify(entry)
    if (!navigator.sendBeacon?.('/api/log', body)) {
      void fetch('/api/log', { method: 'POST', body, keepalive: true })
    }
  } catch {
    // Logging must never break the app.
  }
}

export function errorInfo(e: unknown): Record<string, unknown> {
  if (e && typeof e === 'object') {
    const o = e as { name?: unknown; message?: unknown; code?: unknown; status?: unknown; stack?: unknown }
    return {
      name: o.name,
      message: o.message ?? String(e),
      code: o.code,
      status: o.status,
      stack: typeof o.stack === 'string' ? o.stack.split('\n').slice(0, 5).join('\n') : undefined,
    }
  }
  return { message: String(e) }
}

export function installGlobalErrorLogging(): void {
  window.addEventListener('error', (e) => log('error', 'window.error', errorInfo(e.error ?? e.message)))
  window.addEventListener('unhandledrejection', (e) => log('error', 'unhandledrejection', errorInfo(e.reason)))
}
