/**
 * Small screens: after a tap, make sure what changed can be seen together with the control that changed it.
 * Scrolls just enough to bring `bottom` above the bottom bar, but never pushes `top` off the screen.
 */
export function keepInView(top: Element | null | undefined, bottom: Element | null | undefined) {
  if (!top || !bottom || !window.matchMedia('(max-width: 900px)').matches) return
  // Wait for the new content to be laid out.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const margin = 12, bar = 80
    const above = top.getBoundingClientRect().top - margin, below = bottom.getBoundingClientRect().bottom - (window.innerHeight - bar)
    const by = below > 0 ? Math.min(below, above) : Math.min(0, above)
    if (Math.abs(by) < 4) return
    window.scrollBy({ top: by, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  }))
}
