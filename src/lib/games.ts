import type { Format } from './types'

/** "Mixed, games unknown" (e.g. imported monthly totals). Exclusive with specific games. */
export const MIXED = 'Mixed'

/**
 * Chip toggle rules:
 * - table games: single choice
 * - picking Mixed clears specific games; picking a specific game clears Mixed
 * - the last selected game can't be deselected (a session always has a game)
 */
export function toggleGame(games: string[], game: string, format: Format): string[] {
  if (format === 'table_game') return [game]
  if (game === MIXED) return [MIXED]
  const specific = games.filter((g) => g !== MIXED)
  if (specific.includes(game)) {
    const next = specific.filter((g) => g !== game)
    return next.length > 0 ? next : specific
  }
  return [...specific, game]
}

/** True when the session counts as a mixed game: several games picked, or Mixed itself. */
export function isMixed(games: string[]): boolean {
  return games.length > 1 || games[0] === MIXED
}

/** Display: "NLH", "Mixed", "Mixed (NLH + PLO)". */
export function gameLabel(games: string[]): string {
  if (games.length === 0) return '—'
  if (games.length === 1) return games[0]
  return `${MIXED} (${games.join(' + ')})`
}

/** Grouping key for stats: one game, or "Mixed". */
export function gameBucket(games: string[]): string {
  return isMixed(games) ? MIXED : games[0] ?? '—'
}
