import type { TouchEvent } from 'react'

/** Shortest sideways travel, in px, that counts as a swipe. */
const MIN = 45
let from = [0, 0]

/** Touch handlers for a horizontal swipe; `turn` gets 1 for the next item and -1 for the previous. Vertical scrolling stays free. */
export const swipe = (turn: (by: 1 | -1) => void) => ({
  onTouchStart: (event: TouchEvent) => { from = [event.touches[0].clientX, event.touches[0].clientY] },
  onTouchEnd: (event: TouchEvent) => {
    const dx = event.changedTouches[0].clientX - from[0], dy = event.changedTouches[0].clientY - from[1]
    if (Math.abs(dx) > MIN && Math.abs(dx) > 1.5 * Math.abs(dy)) turn(dx < 0 ? 1 : -1)
  },
})
