import { useEffect, useRef, useState } from 'react'

type Loaded<T> = { key: string; value?: T; error?: string }

/**
 * Loads `key` and keeps the previous value on screen until the next one arrives. `loadedKey` tells which key the
 * value belongs to, so callers can ignore values from another place.
 */
export function useLoaded<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T>>({ key: '' })
  const [attempt, setAttempt] = useState(0)
  const loader = useRef(load)
  useEffect(() => { loader.current = load })
  useEffect(() => {
    if (key === null) return
    let current = true
    loader.current().then(
      (value) => { if (current) setState({ key, value }) },
      (error: unknown) => { if (current) setState((previous) => ({ ...previous, key, error: error instanceof Error ? error.message : 'The data could not be loaded.' })) },
    )
    return () => { current = false }
  }, [key, attempt])
  return { value: state.value, loadedKey: state.key, error: state.key === key ? state.error : undefined, loading: key !== null && state.key !== key, retry: () => setAttempt((n) => n + 1) }
}

/** True once the element has come near the viewport; figures load their data only then. */
export function useNear<T extends Element>() {
  const ref = useRef<T>(null)
  const [near, setNear] = useState(false)
  useEffect(() => {
    if (!ref.current || near) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) setNear(true) }, { rootMargin: '600px' })
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [near])
  return [ref, near] as const
}

/**
 * A finger covers what it touches, so a value read by touch stays after the finger lifts and closes with the next
 * touch outside. Returns the element's ref and its handlers
 * for pointerleave and for pointercancel, which runs when the touch turns into scrolling.
 */
export function useReadout<T extends Element>(open: boolean, close: () => void) {
  const ref = useRef<T>(null)
  const closing = useRef(close)
  useEffect(() => { closing.current = close })
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (!ref.current?.contains(event.target as Node)) closing.current() }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  return [ref, (event: React.PointerEvent) => { if (event.pointerType !== 'touch') close() }, close] as const
}

/** Keeps a panel fixed to the bottom of a phone above the keyboard, and lower while typing, so the chart stays in view. */
export function useSheet<T extends HTMLElement>(open: boolean, close: () => void, showChart: () => void) {
  const ref = useRef<T>(null)
  const closing = useRef(close)
  const showing = useRef(showChart)
  useEffect(() => { closing.current = close; showing.current = showChart })
  useEffect(() => {
    const viewport = window.visualViewport
    if (!open || !viewport) return
    let typing = false
    let settle = 0
    const place = () => {
      const covered = document.documentElement.clientHeight - viewport.height
      const keyboard = viewport.scale < 1.05 && covered > 120
      ref.current?.toggleAttribute('data-typing', keyboard)
      ref.current?.style.setProperty('--sheet-bottom', keyboard ? `${Math.max(0, covered - viewport.offsetTop)}px` : '0px')
      ref.current?.style.setProperty('--sheet-height', keyboard ? `${viewport.height * 0.52}px` : '52dvh')
      // iOS scrolls the page when the keyboard opens and leaves it there, which pushes the chart away.
      if (typing !== keyboard) { typing = !typing; window.clearTimeout(settle); settle = window.setTimeout(() => showing.current(), 120) }
    }
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') closing.current() }
    // Choosing something puts the keyboard away, so the whole chart shows the result.
    const onClick = (event: MouseEvent) => {
      const field = document.activeElement
      if (event.target instanceof Element && event.target.closest('button, label') && field instanceof HTMLInputElement && field.type === 'search') field.blur()
    }
    // Turning the phone moves the chart, so it is brought back beside the panel.
    const orientation = window.matchMedia('(orientation: landscape)')
    const onTurn = () => { window.clearTimeout(settle); settle = window.setTimeout(() => showing.current(), 400) }
    const panel = ref.current
    place()
    orientation.addEventListener('change', onTurn)
    panel?.addEventListener('click', onClick)
    viewport.addEventListener('resize', place)
    viewport.addEventListener('scroll', place)
    window.addEventListener('keydown', onKey)
    return () => { window.clearTimeout(settle); orientation.removeEventListener('change', onTurn); panel?.removeEventListener('click', onClick); viewport.removeEventListener('resize', place); viewport.removeEventListener('scroll', place); window.removeEventListener('keydown', onKey) }
  }, [open])
  return ref
}

export function useWidth<T extends Element>(initial: number) {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(initial)
  useEffect(() => {
    if (!ref.current) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
