import { useEffect, useRef } from 'react'

/**
 * Browser Back closes the topmost overlay (modal or bottom sheet) instead of
 * navigating the app. Every overlay shares one sentinel history entry so a
 * sheet opened on top of another never changes the route, and the app's hash
 * remains untouched.
 *
 * The close callback is stored by reference, so an inline onClose does not
 * re-register the overlay on every render.
 */

type OverlayEntry = { close: () => void }

const stack: OverlayEntry[] = []
let sentinel = false
let listening = false
let removalTimer: number | null = null

function pushSentinel(): void {
  if (sentinel || typeof window === 'undefined') return
  sentinel = true
  window.history.pushState({ ...window.history.state, __btpOverlay: true }, '')
}

function onPopState(): void {
  if (!sentinel) return
  sentinel = false
  const top = stack.pop()
  top?.close()
  // Other overlays are still open: give the next Back its own sentinel.
  if (stack.length > 0) pushSentinel()
}

function ensureListener(): void {
  if (listening || typeof window === 'undefined') return
  listening = true
  window.addEventListener('popstate', onPopState)
}

export function registerOverlay(close: () => void): () => void {
  const entry: OverlayEntry = { close }
  stack.push(entry)
  ensureListener()
  if (removalTimer !== null) {
    window.clearTimeout(removalTimer)
    removalTimer = null
  }
  pushSentinel()

  return () => {
    const index = stack.indexOf(entry)
    if (index >= 0) stack.splice(index, 1)
    if (stack.length > 0) return
    // Defer: when one modal replaces another in the same render (edit list →
    // editor), the incoming overlay must keep the sentinel.
    removalTimer = window.setTimeout(() => {
      removalTimer = null
      if (stack.length > 0 || !sentinel) return
      sentinel = false
      window.history.back()
    }, 0)
  }
}

export function useOverlayBack(open: boolean, onClose: () => void): void {
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    return registerOverlay(() => closeRef.current())
  }, [open])
}
