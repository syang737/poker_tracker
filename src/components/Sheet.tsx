import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useIsDesktop } from '../lib/useIsDesktop'

/** Keeps an overlay mounted for its exit animation after `open` turns false. */
function usePresence(open: boolean, ms = 150) {
  const [mounted, setMounted] = useState(open)
  if (open && !mounted) setMounted(true) // adjust during render: mount in the same frame
  useEffect(() => {
    if (open) return
    const t = setTimeout(() => setMounted(false), ms)
    return () => clearTimeout(t)
  }, [open, ms])
  return { mounted, closing: mounted && !open }
}

interface Props {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
  footer?: ReactNode
  /** The trigger; on desktop the overlay drops down from it instead of sliding up as a sheet. */
  anchor?: RefObject<HTMLElement | null>
  /** Popover width on desktop (defaults to the trigger's width, at least 260px). */
  width?: number
}

/**
 * The one overlay behind every custom menu and picker. Enters on mount (no frame wait),
 * closes on outside tap or Escape, and hands focus back to the trigger.
 */
export default function Sheet({ open, onClose, title, children, footer, anchor, width }: Props) {
  const desktop = useIsDesktop()
  const { mounted, closing } = usePresence(open)
  const panel = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  useEffect(() => { closeRef.current = onClose })
  const popover = desktop && !!anchor

  // Position the popover against its trigger (straight on the element: it's layout, not state),
  // flipping above when there's no room below.
  useLayoutEffect(() => {
    const el = panel.current
    if (!open || !popover || !anchor?.current || !el) return
    const r = anchor.current.getBoundingClientRect()
    const w = Math.min(window.innerWidth - 16, width ?? Math.max(r.width, 260))
    const below = window.innerHeight - r.bottom - 12
    const above = r.top - 12
    const down = below >= 320 || below >= above
    Object.assign(el.style, {
      left: `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`,
      width: `${w}px`,
      top: down ? `${r.bottom + 6}px` : '',
      bottom: down ? '' : `${window.innerHeight - r.top + 6}px`,
      maxHeight: `${down ? below : above}px`,
      transformOrigin: down ? 'top' : 'bottom',
    })
  }, [open, popover, anchor, width])

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeRef.current()
    window.addEventListener('keydown', onKey)
    let cleanup = () => {}
    if (popover) {
      const outside = (e: PointerEvent) => {
        const t = e.target as Node
        if (!panel.current?.contains(t) && !anchor?.current?.contains(t)) closeRef.current()
      }
      const away = () => closeRef.current()
      document.addEventListener('pointerdown', outside)
      window.addEventListener('resize', away)
      cleanup = () => { document.removeEventListener('pointerdown', outside); window.removeEventListener('resize', away) }
    } else {
      const overflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
      cleanup = () => { document.body.style.overflow = overflow }
    }
    // Focus the selected option if there is one, else the panel itself.
    const sel = panel.current?.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"]')
    ;(sel ?? panel.current)?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKey)
      cleanup()
      opener?.focus?.({ preventScroll: true })
    }
  }, [open, popover, anchor])

  if (!mounted) return null

  if (popover) {
    return createPortal(
      <div className={closing ? 'overlay-closing' : ''}>
        <div ref={panel} role="dialog" aria-label={title} tabIndex={-1}
          className="pop-panel fixed z-50 flex flex-col overflow-hidden rounded-lg border border-line bg-surface outline-none">
          <div className="overflow-y-auto overscroll-contain p-1.5">{children}</div>
          {footer && <div className="border-t border-line px-3 py-2.5">{footer}</div>}
        </div>
      </div>,
      document.body,
    )
  }

  return createPortal(
    <div className={`fixed inset-0 z-50 flex flex-col justify-end ${closing ? 'overlay-closing' : ''}`}>
      <button type="button" aria-label="Close" tabIndex={-1} onClick={onClose}
        className="sheet-backdrop absolute inset-0 bg-ink/25 active:transform-none dark:bg-black/50" />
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
