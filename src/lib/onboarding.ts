import type { Session, Venue } from './types'

/** A brand-new account: nothing logged and no venues yet. */
export const isNewUser = (sessions: Session[], venues: Venue[]) => sessions.length === 0 && venues.length === 0

// Per user and per device: the welcome screen is only relevant while the account is empty,
// so seeing it once more on a new device (still empty) is fine and needs no schema change.
const key = (userId: string) => `poker.onboarded.${userId}`

export function onboardingDone(userId: string | undefined): boolean {
  if (!userId) return true
  try { return localStorage.getItem(key(userId)) === '1' } catch { return true }
}

export function finishOnboarding(userId: string | undefined): void {
  if (!userId) return
  try { localStorage.setItem(key(userId), '1') } catch { /* private mode: show again next time */ }
}
