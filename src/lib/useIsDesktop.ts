import { useSyncExternalStore } from 'react'

// Desktop = a real pointer and room to spare. Phones and tablets keep touch-first UI.
const QUERY = '(min-width: 768px) and (hover: hover) and (pointer: fine)'

const subscribe = (cb: () => void) => {
  const mq = window.matchMedia(QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export const useIsDesktop = () => useSyncExternalStore(subscribe, () => window.matchMedia(QUERY).matches, () => false)
