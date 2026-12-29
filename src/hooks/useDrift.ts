import { useEffect, type RefObject } from 'react'

/** Pixels per second the strip moves on its own. */
const SPEED = 30
/** Per second. How quickly a flick settles back to SPEED; higher is quicker. */
const SETTLE = 2.5

/**
 * Lets a strip drift sideways without end, and lets a finger or mouse drag or flick it. The track must hold the same
 * content twice. Vertical scrolling stays free if its parent has `touch-action: pan-y`. With reduced motion it only drags.
 */
export function useDrift(track: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const strip = track.current
    const box = strip?.parentElement
    if (!strip || !box) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)')
    let x = 0, speed = 0, held = false, pointerX = 0, movedAt = 0, last = 0, frame = 0

    const tick = (now: number) => {
      const dt = Math.min(50, now - last) / 1000
      last = now
      if (!held) {
        speed += ((still.matches ? 0 : SPEED) - speed) * (1 - Math.exp(-SETTLE * dt))
        x += speed * dt
      }
      const loop = strip.scrollWidth / 2
      if (loop) x = ((x % loop) + loop) % loop
      strip.style.transform = `translate3d(${-x}px, 0, 0)`
      frame = requestAnimationFrame(tick)
    }
    const down = (event: PointerEvent) => { held = true; speed = 0; pointerX = event.clientX; movedAt = event.timeStamp; box.setPointerCapture(event.pointerId) }
    const move = (event: PointerEvent) => {
      if (!held) return
      const by = pointerX - event.clientX
      const dt = Math.max(1, event.timeStamp - movedAt) / 1000
      speed = 0.3 * speed + 0.7 * (by / dt)
      x += by; pointerX = event.clientX; movedAt = event.timeStamp
    }
    const up = (event: PointerEvent) => { if (held && event.timeStamp - movedAt > 80) speed = 0; held = false }

    const seen = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(tick) }
    })
    seen.observe(box)
    box.addEventListener('pointerdown', down); box.addEventListener('pointermove', move)
    box.addEventListener('pointerup', up); box.addEventListener('pointercancel', up)
    return () => {
      cancelAnimationFrame(frame); seen.disconnect()
      box.removeEventListener('pointerdown', down); box.removeEventListener('pointermove', move)
      box.removeEventListener('pointerup', up); box.removeEventListener('pointercancel', up)
    }
  }, [track])
}
