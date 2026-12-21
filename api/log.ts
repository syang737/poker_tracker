// Vercel Function: receives client-side log events and prints them, so they appear in
// Vercel → Project → Logs. The app is otherwise a static site with no server to log from.
// Never send passwords or tokens here.

const MAX_BODY = 8_000

export async function POST(request: Request): Promise<Response> {
  const text = (await request.text()).slice(0, MAX_BODY)
  let entry: Record<string, unknown>
  try {
    entry = JSON.parse(text)
  } catch {
    return new Response('bad json', { status: 400 })
  }
  const level = entry.level === 'error' ? 'error' : entry.level === 'warn' ? 'warn' : 'info'
  const line = JSON.stringify({ ...entry, ua: request.headers.get('user-agent') ?? undefined })
  console[level](`[client] ${line}`)
  return new Response(null, { status: 204 })
}
