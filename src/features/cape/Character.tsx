import { useEffect, useRef } from 'react'
import { characterOutlines } from './characterOutlines'

export type CharacterName = 'blue' | 'yellow' | 'green' | 'orange'
const FRAMES = 16
const source = (name: CharacterName, frame: number) => `/assets/figma/cape/characters/${name}-${String(frame).padStart(2, '0')}.webp`
const ease = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c) }
/** Loops used by the interaction steps: seconds → 0 (upright) … 1 (slouched). */
const LOOPS = {
  sink: (t: number) => { const s = t % 6; return s < 5 ? ease((s - 0.4) / 2.8) : 1 - ease((s - 5) / 0.8) },
  rise: (t: number) => { const s = t % 6; return s < 5 ? 1 - ease((s - 1) / 1.1) : ease((s - 5) / 0.9) },
}

/**
 * The portfolio's Blender character between sitting upright and slouching, as pre-rendered frames on a canvas.
 * `slouch` (0–1) moves there; `loop` plays by itself while visible. `target` draws the dotted outline of the upright pose.
 */
export function Character({ name, slouch = 0, loop, target, label }: { name: CharacterName; slouch?: number; loop?: keyof typeof LOOPS; target?: boolean; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const goal = useRef(slouch), at = useRef(slouch), kick = useRef<() => void>(() => {})
  useEffect(() => { goal.current = slouch; kick.current() }, [slouch])
  useEffect(() => {
    const element = canvas.current!, context = element.getContext('2d')!
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let images: HTMLImageElement[] = [], frame = 0, shown = -1, last = 0, clock = 0, visible = false
    const draw = () => {
      const image = images[Math.round(at.current * (FRAMES - 1))]
      if (!image?.complete || !image.naturalWidth || shown === at.current) return
      shown = at.current
      context.clearRect(0, 0, element.width, element.height); context.drawImage(image, 0, 0, element.width, element.height)
    }
    const step = (time: number) => {
      frame = 0
      const dt = Math.min(0.05, (time - last) / 1000); last = time
      if (loop) { clock += dt; at.current = still ? (loop === 'sink' ? 1 : 0) : LOOPS[loop](clock) }
      else if (still) at.current = goal.current
      else { const gap = goal.current - at.current; at.current = Math.abs(gap) < 0.004 ? goal.current : at.current + gap * (1 - Math.exp(-dt * 6)) }
      draw()
      if (visible && !still && (loop || at.current !== goal.current)) wake()
    }
    const wake = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step) } }
    kick.current = wake
    const watch = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (!visible) return
      if (!images.length) images = Array.from({ length: FRAMES }, (_, i) => { const image = new Image(); image.onload = () => { shown = -1; draw() }; image.src = source(name, i); return image })
      wake()
    }, { rootMargin: '300px' })
    watch.observe(element)
    return () => { watch.disconnect(); cancelAnimationFrame(frame); images.forEach((image) => { image.onload = null }); kick.current = () => {} }
  }, [name, loop])
  return <div className="cape-character">
    {target !== undefined && <svg viewBox="0 0 1000 1000" className={target ? 'is-on' : ''} aria-hidden="true"><path d={characterOutlines[name]} /></svg>}
    <canvas ref={canvas} width="800" height="800" role="img" aria-label={label} />
  </div>
}
