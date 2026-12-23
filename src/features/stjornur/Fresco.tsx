import { useEffect, useRef } from 'react'
import { fresco } from '../../config/stjornur'
import './fresco.css'

/** The film's opening narration. `at` is where the line starts, as a fraction of the fresco's width. */
const lines = [
  { at: 0, text: 'No one knows who left this fresco behind.' },
  { at: 0.17, text: 'It foretells that a giant spirit stone will fall from the sky.' },
  { at: 0.35, text: 'The earth will shake.' },
  { at: 0.5, text: 'Blue energy will flood everything in sight.' },
  { at: 0.665, text: 'It is a sign from the gods: people may travel to the sacred ring mountain.' },
  { at: 0.835, text: 'There, spirit stones never run out. There is even a blue “ocean”.' },
]

/**
 * The fresco as one long picture that slides sideways (drag, swipe, trackpad or arrow keys), with the
 * narration under it. The lines travel with the picture a little slower, and the one being told lights up.
 */
export function Fresco() {
  const view = useRef<HTMLDivElement>(null)
  const strip = useRef<HTMLDivElement>(null)
  const mark = useRef<HTMLElement>(null)
  const speed = useRef(0)
  const glide = useRef(0)

  useEffect(() => {
    const el = view.current, row = strip.current
    if (!el || !row) return
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const texts = [...row.querySelectorAll<HTMLElement>('p')]
    const update = () => {
      const width = row.offsetWidth, range = Math.max(1, el.scrollWidth - el.clientWidth), t = Math.min(1, Math.max(0, el.scrollLeft / range))
      // The point being told runs from the left edge to the right edge, so the first and last line get their turn.
      const told = t * (lines.length - 1)
      texts.forEach((p, i) => {
        const away = lines[i].at * width - el.scrollLeft - t * (el.clientWidth - p.offsetWidth)
        p.style.transform = still ? '' : `translateX(${(-away * fresco.lag).toFixed(1)}px)`
        // One line is always lit; they swap halfway between two.
        const lit = Math.min(1, Math.max(0, (0.6 - Math.abs(told - i)) / 0.2))
        p.style.opacity = String(fresco.quiet + (1 - fresco.quiet) * lit)
      })
      if (mark.current) mark.current.style.left = `${t * 100}%`
    }
    const observer = new ResizeObserver(update)
    observer.observe(el); observer.observe(row)
    el.addEventListener('scroll', update, { passive: true })
    return () => { observer.disconnect(); el.removeEventListener('scroll', update); cancelAnimationFrame(glide.current) }
  }, [])

  // Touch and trackpad scroll natively; the mouse drags, and lets go with a short glide.
  const drag = useRef<{ x: number; time: number } | null>(null)
  const down = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    cancelAnimationFrame(glide.current)
    speed.current = 0
    drag.current = { x: event.clientX, time: event.timeStamp }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const dx = drag.current.x - event.clientX, dt = Math.max(1, event.timeStamp - drag.current.time)
    event.currentTarget.scrollLeft += dx
    speed.current = speed.current * 0.6 + (dx / dt) * 0.4
    drag.current = { x: event.clientX, time: event.timeStamp }
  }
  const up = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return
    const el = event.currentTarget, held = event.timeStamp - drag.current.time > 80
    drag.current = null
    if (held || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let last = performance.now(), x = el.scrollLeft
    const step = (now: number) => {
      const dt = Math.min(40, now - last); last = now
      x += speed.current * dt
      speed.current *= Math.exp(-dt / fresco.glideMs)
      el.scrollLeft = x
      if (Math.abs(speed.current) > 0.02) glide.current = requestAnimationFrame(step)
    }
    glide.current = requestAnimationFrame(step)
  }

  return <div className="story-media fresco">
    <div className="fresco__view" ref={view} tabIndex={0} role="region" aria-label="Fresco, scrolls sideways" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onWheel={() => cancelAnimationFrame(glide.current)}>
      <div className="fresco__strip" ref={strip}>
        <img src="/assets/stjornur/process/fresco.webp" width={4800} height={1014} alt="Fresco: stones fall from the sky, the ground shakes, a blue sea spreads, and a giant ring stands over the people" loading="lazy" draggable={false} data-no-zoom />
        <div className="fresco__lines">{lines.map((line) => <p key={line.at} style={{ left: `${line.at * 100}%` }}>{line.text}</p>)}</div>
      </div>
    </div>
    <div className="fresco__bar" aria-hidden="true"><i ref={mark} /></div>
  </div>
}
