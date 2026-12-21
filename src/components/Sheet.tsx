import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * Bottom sheet used by every custom menu and picker. Slides up over a dimmed page,
 * closes on backdrop tap or Escape, and returns focus to whatever opened it.
 */
export default function Sheet({ open, onClose, title, children, footer }: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
}) {
  const [mounted, setMounted] = useState(open)
  const [shown, setShown] = useState(false)
  const panel = useRef<HTMLDivElement>(null)
  const opener = useRef<Element | null>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })

  // Mount as soon as it opens (adjusting state during render is the React-sanctioned way).
  if (open && !mounted) setMounted(true)

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement
      // Two frames: paint in the closed position first, so the slide-in transition runs.
      let id = requestAnimationFrame(() => { id = requestAnimationFrame(() => setShown(true)) })
      return () => cancelAnimationFrame(id)
    }
    ;(opener.current as HTMLElement | null)?.focus?.()
    // Unmount after the slide-out transition.
    const t = setTimeout(() => { setMounted(false); setShown(false) }, 160)
    return () => clearTimeout(t)
  }, [open])

  useEffect(() => {
    if (!mounted) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    panel.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      window.removeEventListener('keydown', onKey)
    }
  }, [mounted])

  if (!mounted) return null
  return createPortal(
    <div className={`fixed inset-0 z-50 flex flex-col justify-end ${open && shown ? '' : 'sheet-closed'}`}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose}
        className="sheet-backdrop absolute inset-0 bg-ink/25 active:transform-none" />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}
        className="sheet-panel relative mx-auto flex max-h-[85dvh] w-full max-w-lg flex-col rounded-t-xl border-t border-line bg-surface outline-none">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" onClick={onClose} className="-mr-2 rounded px-2 py-1 text-sm text-muted active:bg-stone">Close</button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-2 pb-3">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
        <div className="pb-[env(safe-area-inset-bottom)]" />
      </div>
    </div>,
    document.body,
  )
}
