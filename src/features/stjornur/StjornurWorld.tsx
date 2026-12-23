import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { world } from '../../config/stjornur'
import { PHONE, useMediaQuery } from '../../hooks/useMediaQuery'
import { chapters, type Chapter } from './chapters'
import type { ScreenPoint, WorldApi } from './scene/createWorld'
import './world.css'

/** Console for the ring: dev server only, at /work/stjornur/?tune. Left out of the build. */
const Tuner = import.meta.env.DEV && new URLSearchParams(window.location.search).has('tune') ? lazy(() => import('./tuner/RingTuner')) : null

const STILLS: Record<string, [string, string]> = {
  planet: ['/assets/stjornur/still-orbit.webp', 'Two Stjörnur among asteroids above the planet'],
  creature: ['/assets/stjornur/still-creature.webp', 'A Stjörnur, a spiked ring creature with a glowing cyan core'],
  ring: ['/assets/stjornur/still-world.webp', 'World setting: a ringed planet under meteorite attack'],
  mural: ['/assets/stjornur/fresco-sm.webp', 'Fresco of falling stones, rituals and a giant ring in the sky'],
}

/** `*words*` → energy colour. */
function Copy({ text }: { text: string }) {
  return <>{text.split('*').map((part, i) => i % 2 ? <em key={i}>{part}</em> : part)}</>
}

/** Number of notes visible at a point inside the chapter; -1 while the camera is still travelling. */
const reached = (c: Chapter, local: number) => Math.abs(local) > 0.4 ? -1 : c.notes.filter((n) => local >= n.from).length

/**
 * Scroll-driven history of the Stjörnur ecosystem. The section is one viewport of sticky canvas
 * inside a tall track; scroll position is time: it moves the camera and builds the world step by
 * step, while the text appears next to the thing it describes.
 * The Three.js world is loaded only when the section approaches the viewport.
 */
export function StjornurWorld() {
  const phone = useMediaQuery(PHONE)
  const trackRef = useRef<HTMLDivElement>(null)
  const hostRef = useRef<HTMLDivElement>(null)
  const noteRefs = useRef(new Map<string, HTMLElement>())
  const lineRefs = useRef(new Map<string, SVGGElement>())
  const api = useRef<WorldApi | null>(null)
  const [state, setState] = useState<'idle' | 'loading' | 'ready' | 'failed'>('idle')
  const [loaded, setLoaded] = useState(0)
  /** "chapter:notes", so scrolling only re-renders when something appears or leaves. */
  const [moment, setMoment] = useState('0:0')
  const [active, notes] = moment.split(':').map(Number)

  const progress = useCallback(() => {
    const track = trackRef.current
    if (!track) return 0
    const rect = track.getBoundingClientRect()
    return Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height - window.innerHeight))) * (chapters.length - 1)
  }, [])

  const goTo = useCallback((i: number) => {
    const track = trackRef.current
    if (!track) return
    // Land a little past the middle so the notes of the chapter are already on screen.
    const t = Math.min(chapters.length - 1, i === 0 ? 0 : i + 0.13)
    const top = track.getBoundingClientRect().top + window.scrollY
    window.scrollTo({ top: top + (t / (chapters.length - 1)) * (track.offsetHeight - window.innerHeight), behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }, [])

  useEffect(() => {
    const track = trackRef.current, host = hostRef.current
    if (!track || !host) return
    let disposed = false, started = false
    // A straight line from the edge of the note to the point it talks about.
    const place = (points: Map<string, ScreenPoint>) => {
      for (const [id, line] of lineRefs.current) {
        const p = points.get(id), note = noteRefs.current.get(id)
        const on = Boolean(p?.visible && note?.classList.contains('world__note--on'))
        line.classList.toggle('world__line--on', on)
        if (!p || !note) continue
        // A pinned label stands right next to its point and needs no line.
        if (note.classList.contains('world__note--pin')) {
          note.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`; note.style.visibility = p.visible ? 'visible' : 'hidden'
          line.children[1].setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
          continue
        }
        if (!on) continue
        const left = note.offsetLeft, right = left + note.offsetWidth, top = note.offsetTop, bottom = top + note.offsetHeight, beside = p.x > right || p.x < left
        const x = p.x > right ? right + 14 : p.x < left ? left - 14 : p.x, y = beside ? (top + bottom) / 2 : p.y > bottom ? bottom + 10 : top - 10
        const length = Math.hypot(p.x - x, p.y - y), stop = Math.max(0, 1 - 12 / Math.max(length, 1))
        line.children[0].setAttribute('d', `M${x.toFixed(1)} ${y.toFixed(1)}L${(x + (p.x - x) * stop).toFixed(1)} ${(y + (p.y - y) * stop).toFixed(1)}`)
        line.children[1].setAttribute('transform', `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})`)
      }
    }
    const start = async () => {
      if (started) return
      started = true
      setState('loading')
      try {
        if (import.meta.env.DEV && Tuner) await import('./tuner/ringTuning')
        const { createWorld } = await import('./scene/createWorld')
        if (disposed) return
        const instance = await createWorld(host, { phone, reduced: window.matchMedia('(prefers-reduced-motion: reduce)').matches, onProgress: (r) => { if (!disposed) setLoaded(r) }, onReady: () => { if (!disposed) setState('ready') }, onPoints: place })
        if (disposed) { instance.dispose(); return }
        api.current = instance
        instance.setProgress(progress())
        instance.setActive(onScreen)
      } catch (error) {
        console.warn('Stjörnur world could not start; showing stills instead.', error)
        if (!disposed) { host.replaceChildren(); setState('failed') }
      }
    }
    let onScreen = false
    const near = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { near.disconnect(); void start() } }, { rootMargin: '120% 0px' })
    const seen = new IntersectionObserver(([entry]) => { onScreen = entry.isIntersecting; api.current?.setActive(onScreen) })
    const scroll = () => { const t = progress(), i = Math.round(t); setMoment(`${i}:${reached(chapters[i], t - i)}`); api.current?.setProgress(t) }
    near.observe(track); seen.observe(track)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('resize', scroll)
    scroll()
    return () => {
      disposed = true
      near.disconnect(); seen.disconnect()
      window.removeEventListener('scroll', scroll); window.removeEventListener('resize', scroll)
      api.current?.dispose(); api.current = null
    }
  }, [phone, progress])

  // Drag to look around; a press that does not move calls a meteor to that point.
  const press = useRef<{ x: number; y: number; moved: number } | null>(null)
  const ndc = (event: React.PointerEvent) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return [((event.clientX - rect.left) / rect.width) * 2 - 1, 1 - ((event.clientY - rect.top) / rect.height) * 2] as const
  }
  const down = (event: React.PointerEvent) => { if (event.button === 0) { press.current = { x: event.clientX, y: event.clientY, moved: 0 }; event.currentTarget.setPointerCapture(event.pointerId) } }
  const move = (event: React.PointerEvent) => {
    if (event.pointerType === 'mouse') api.current?.pointer(...ndc(event))
    const p = press.current
    if (!p) return
    const dx = event.clientX - p.x, dy = event.clientY - p.y
    p.x = event.clientX; p.y = event.clientY; p.moved += Math.abs(dx) + Math.abs(dy)
    if (p.moved > 6) api.current?.orbit(dx, event.pointerType === 'touch' ? 0 : dy)
  }
  const release = (event: React.PointerEvent) => {
    if (press.current && press.current.moved <= 6 && event.type === 'pointerup') api.current?.pick(...ndc(event))
    press.current = null
  }

  if (state === 'failed') return <section className="world world--still" aria-label="The world of Stjörnur">
    {chapters.map((c) => <article className="world__still" key={c.id}>
      {STILLS[c.id] && <img src={STILLS[c.id][0]} alt={STILLS[c.id][1]} />}
      <h2>{c.title}</h2><p><Copy text={c.text} /></p>
      {c.notes.map((n) => <p key={n.id}><Copy text={n.text} /></p>)}
    </article>)}
  </section>

  return <section className={`world world--${state}`} aria-label="The world of Stjörnur, interactive">
    {Tuner && <Suspense><Tuner api={api} ready={state === 'ready'} /></Suspense>}
    <div className="world__track" ref={trackRef} style={{ height: `${(chapters.length - 1) * world.chapterHeightVh + 100}vh` }}>
      <div className="world__stage">
        <div className="world__canvas" ref={hostRef} onPointerDown={down} onPointerMove={move} onPointerUp={release} onPointerCancel={release} />
        <div className="world__shade" aria-hidden="true" />
        <svg className="world__lines" aria-hidden="true">
          {chapters.flatMap((c) => c.notes.filter((n) => n.at).map((n) => <g key={n.id} className="world__line" ref={(el) => { if (el) lineRefs.current.set(n.id, el); else lineRefs.current.delete(n.id) }}><path /><g><path d="M-9-4V-9H-4M4-9H9V-4M9 4V9H4M-4 9H-9V4" /><rect x="-2" y="-2" width="4" height="4" /></g></g>))}
        </svg>
        {chapters.map((c, i) => {
          const on = active === i && notes >= 0
          const list = (column: 'right' | undefined) => c.notes.some((n) => n.column === column) && <div className="world__notes">{c.notes.map((n, k) => {
            if (n.column !== column) return null
            const target = n.to ? chapters.findIndex((x) => x.id === n.to) : -1
            // On phones only the latest note is shown, in the place of the text before it.
            const props = { className: `world__note ${n.to && !phone ? 'world__note--pin' : ''} ${on && k < notes ? 'world__note--on' : ''} ${k === notes - 1 ? 'world__note--last' : ''}`, ref: (el: HTMLElement | null) => { if (el) noteRefs.current.set(n.id, el); else noteRefs.current.delete(n.id) } }
            return target >= 0 ? <button type="button" key={n.id} {...props} onClick={() => goTo(target)}><Copy text={n.text} /></button> : <p key={n.id} {...props}><Copy text={n.text} /></p>
          })}</div>
          return <article key={c.id} className={`world__chapter world__chapter--${c.side} ${c.layout ? `world__chapter--${c.layout}` : ''} ${on ? 'world__chapter--on' : ''}`} inert={!on}>
            <div className="world__text">
              <div className="world__lead"><h2>{c.title}</h2><p><Copy text={c.text} /></p></div>
              {list(undefined)}
            </div>
            {list('right')}
          </article>
        })}
        <nav className="world__index" aria-label="Chapters">
          {chapters.map((c, i) => <button type="button" key={c.id} aria-current={active === i ? 'step' : undefined} onClick={() => goTo(i)}><span>{c.name}</span><i aria-hidden="true" /></button>)}
        </nav>
        {state !== 'ready' && <div className="world__loading" role="status"><span>Building the planet</span><i style={{ transform: `scaleX(${loaded})` }} /></div>}
      </div>
    </div>
  </section>
}
