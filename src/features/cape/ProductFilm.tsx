import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { CapeAsset } from '../../content/capeAssets'
import { Art } from './Art'
import { keepInView } from './keepInView'
import { productAnchors } from './productAnchors'

/** Pre-rendered in Blender (Cycles) from the product file; see scripts/render-cape-film.py for how to render it again. */
const FILM = {
  /** Views of the turn: columns go round (2.5° each), rows go up and down (4° each). `rest` is where it starts. */
  columns: 33, rows: 7, rest: { column: 16, row: 3 },
  /** Frames of each move towards a part, and their playback in frames per second. */
  zoom: 14, fps: 22,
  /** Pixels of drag per view: sideways, up/down, and sideways with a finger. */
  drag: { column: 13, row: 34, touch: 9 },
  /** How tightly the turn follows the hand, and how long it glides after letting go (seconds of the last speed). */
  follow: 16, glide: 0.12,
  /** Small frames kept decoded for smooth motion (about 1.7 MB each). */
  cache: 90,
}
type Clip = 'turn' | 'A' | 'B' | 'C' | 'D'
type Part = { id: Exclude<Clip, 'turn'>; title: string; side: 'left' | 'right'; items: { name?: string; text: string; art: CapeAsset; alt: string }[] }
const PARTS: Part[] = [
  { id: 'A', title: 'Hardware', side: 'left', items: [
    { name: 'Inertial measurement unit (IMU)', text: 'The IMU sensor detects the angle and variation of the XYZ axes at each point.', art: 'imu-front', alt: 'WT9011DCL inertial measurement unit' },
    { name: 'Vibration heating element', text: 'Heating and vibration remind the user when there is no smart interface.', art: 'vibration', alt: 'Vibration heating element, assembled and exploded' },
  ] },
  { id: 'B', title: 'Breathable knit', side: 'left', items: [{ text: 'A unique knitting process keeps the product breathable at a certain thickness, without adding to the burden of wearing it.', art: 'knit', alt: 'Knitted structure letting warm air rise through it' }] },
  { id: 'C', title: 'Center island', side: 'right', items: [{ text: 'The center island gathers all data and provides the power.', art: 'charging', alt: 'Center island with its charging cable' }] },
  { id: 'D', title: 'Brace', side: 'right', items: [{ text: 'The built-in skeleton provides an ergonomic, tightening structure for a stable fit on the user’s body.', art: 'brace', alt: 'Built-in skeleton tightening around the shoulder' }] },
]
type Player = { choose(part: Part['id'] | null): void; turn(columns: number, rows: number): void; dispose(): void }
const two = (n: number) => String(n).padStart(2, '0')
const clamp = (n: number, max: number) => Math.min(max, Math.max(0, n))
const viewName = (column: number, row: number) => `turn-${two(column)}-${row}`

/**
 * Two sizes of every view: `s/` (800 px) decoded off the main thread and played while things move, `l/` (1600 px) drawn once they stop.
 */
function createPlayer(stage: HTMLElement, canvas: HTMLCanvasElement, leaders: SVGSVGElement): Player {
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const context = canvas.getContext('2d')!
  // A finger only turns it sideways (up and down scrolls the page), so phones load one row and keep fewer frames.
  const touch = window.matchMedia('(pointer: coarse)').matches, cache = touch ? 48 : FILM.cache
  const rest = { ...FILM.rest }, now = { ...rest }, goal = { ...rest }
  const small = new Map<string, ImageBitmap>(), files = new Map<string, Promise<Blob>>(), decoding = new Set<string>()
  let request = 0, last = 0, zoom = -1, drawn = '', sharp = 0, gone = false
  let part: Part['id'] | null = null, playing: Part['id'] | null = null

  const file = (name: string) => {
    let blob = files.get(name)
    if (!blob) {
      blob = fetch(`/assets/figma/cape/film/s/${name}.webp`).then((response) => { if (!response.ok) throw new Error(name); return response.blob() })
      blob.catch(() => files.delete(name))
      files.set(name, blob)
    }
    return blob
  }
  const decode = (name: string) => {
    const ready = small.get(name)
    if (ready) { small.delete(name); small.set(name, ready); return }
    if (decoding.has(name)) return
    decoding.add(name)
    file(name).then(createImageBitmap).then((bitmap) => {
      if (gone) { bitmap.close(); return }
      small.set(name, bitmap)
      // Least recently wanted goes first.
      if (small.size > cache) { const [oldest, old] = small.entries().next().value!; old.close(); small.delete(oldest) }
      wake()
    }).catch(() => {}).finally(() => decoding.delete(name))
  }
  const around = (column: number, row: number, reach: number) => {
    for (let c = -reach; c <= reach; c++) for (let r = touch ? 0 : -1; r <= (touch ? 0 : 1); r++) {
      const x = column + c, y = row + r
      if (x >= 0 && x < FILM.columns && y >= 0 && y < FILM.rows) decode(viewName(x, y))
    }
  }
  /** The wanted frame, or the closest one already decoded. */
  const pick = (clip: Clip, column: number, row: number, frame: number) => {
    if (clip !== 'turn') { for (let d = 0; d < FILM.zoom; d++) for (const i of [frame - d, frame + d]) { const name = `${clip}-${two(i)}`; if (small.has(name)) return name } }
    let best = '', gap = Infinity
    for (let c = 0; c < FILM.columns; c++) for (let r = 0; r < FILM.rows; r++) {
      const away = Math.abs(c - column) + Math.abs(r - row) * 1.5
      if (away < gap && small.has(viewName(c, r))) { best = viewName(c, r); gap = away }
    }
    return best
  }
  const paint = (image: CanvasImageSource) => { context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height) }
  const sharpen = (name: string) => {
    const image = new Image()
    image.src = `/assets/figma/cape/film/l/${name}.webp`
    image.decode().then(() => { if (!gone && drawn === name && !request) { paint(image); drawn = `${name} sharp` } }).catch(() => {})
  }
  const drawLeaders = () => {
    const box = stage.getBoundingClientRect(), view = canvas.getBoundingClientRect()
    // Between views the targets are blended, so the lines glide.
    const c = Math.floor(now.column), r = Math.floor(now.row), u = now.column - c, v = now.row - r
    const at = (x: number, y: number) => productAnchors[Math.min(FILM.columns - 1, x)][Math.min(FILM.rows - 1, y)]
    leaders.querySelectorAll<SVGGElement>('g').forEach((group, i) => {
      const mix = (k: 0 | 1) => (at(c, r)[i][k] * (1 - u) + at(c + 1, r)[i][k] * u) * (1 - v) + (at(c, r + 1)[i][k] * (1 - u) + at(c + 1, r + 1)[i][k] * u) * v
      const rule = stage.querySelector<HTMLElement>(`[data-part="${PARTS[i].id}"]`)!.getBoundingClientRect()
      const x = view.left - box.left + mix(0) * view.width, y = view.top - box.top + mix(1) * view.height
      const fromX = (PARTS[i].side === 'left' ? rule.right : rule.left) - box.left, fromY = rule.top - box.top + 0.5
      const elbow = fromX + (x - fromX) * 0.3, length = Math.hypot(x - elbow, y - fromY) || 1, radius = 8
      group.children[0].setAttribute('d', `M${fromX} ${fromY}H${elbow}L${x - (x - elbow) / length * radius} ${y - (y - fromY) / length * radius}`)
      group.children[1].setAttribute('cx', String(x)); group.children[1].setAttribute('cy', String(y))
    })
  }
  const step = (time: number) => {
    request = 0
    const dt = Math.min(0.05, (time - last) / 1000); last = time
    const target = part ? rest : goal
    if (playing && part !== playing) { zoom -= dt * FILM.fps * 1.4; if (zoom <= -1) { zoom = -1; playing = null } }
    else {
      const ease = still ? 1 : 1 - Math.exp(-dt * (part ? 9 : FILM.follow))
      for (const axis of ['column', 'row'] as const) { const gap = target[axis] - now[axis]; now[axis] = Math.abs(gap) < 0.02 ? target[axis] : now[axis] + gap * ease }
      if (part && Math.abs(rest.column - now.column) < 0.6 && Math.abs(rest.row - now.row) < 0.6) { playing = part; zoom = still ? FILM.zoom - 1 : Math.min(FILM.zoom - 1, zoom + dt * FILM.fps) }
    }
    const clip: Clip = playing && zoom > -0.5 ? playing : 'turn'
    const column = Math.round(now.column), row = Math.round(now.row), frame = Math.max(0, Math.round(zoom))
    if (clip === 'turn') around(column, row, 4)
    const wanted = clip === 'turn' ? viewName(column, row) : `${clip}-${two(frame)}`
    const name = pick(clip, column, row, frame)
    if (name && !drawn.startsWith(name)) { paint(small.get(name)!); drawn = name }
    drawLeaders()
    const settled = part ? playing === part && zoom === FILM.zoom - 1 : !playing && now.column === goal.column && now.row === goal.row
    window.clearTimeout(sharp)
    if (!settled) wake()
    else if (drawn === wanted) sharp = window.setTimeout(sharpen, 90, wanted)
  }
  function wake() { if (!request && !gone) { last = performance.now(); request = requestAnimationFrame(step) } }

  let held: { id: number; x: number; y: number; time: number; speedX: number; speedY: number } | null = null
  const turnBy = (columns: number, rows: number) => { goal.column = clamp(goal.column + columns, FILM.columns - 1); goal.row = clamp(goal.row + rows, FILM.rows - 1); wake() }
  const down = (event: PointerEvent) => {
    if (part || event.button || (event.target as Element).closest('button')) return
    held = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp, speedX: 0, speedY: 0 }
    stage.setPointerCapture(event.pointerId); stage.classList.add('is-dragging')
  }
  const move = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return
    const x = (event.clientX - held.x) / (event.pointerType === 'touch' ? FILM.drag.touch : FILM.drag.column), y = event.pointerType === 'touch' ? 0 : (event.clientY - held.y) / FILM.drag.row, dt = Math.max(1, event.timeStamp - held.time) / 1000
    // The surface follows the hand: drag right and it turns right, drag down and the top tips towards you.
    turnBy(-x, y)
    held = { ...held, x: event.clientX, y: event.clientY, time: event.timeStamp, speedX: held.speedX * 0.6 - x / dt * 0.4, speedY: held.speedY * 0.6 + y / dt * 0.4 }
  }
  const up = (event: PointerEvent) => {
    if (held?.id !== event.pointerId) return
    if (!still && event.timeStamp - held.time < 60) turnBy(held.speedX * FILM.glide, held.speedY * FILM.glide)
    // Rest on a real view, so the sharp picture and the lines agree.
    goal.column = Math.round(goal.column); goal.row = Math.round(goal.row)
    held = null; stage.classList.remove('is-dragging'); wake()
  }
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    near.disconnect(); around(rest.column, rest.row, 4)
  }, { rootMargin: '900px' })
  // Once in view, fetch the rest, nearest first, a few at a time.
  const inside = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    inside.disconnect()
    const names: string[] = []
    for (let c = 0; c < FILM.columns; c++) for (let r = 0; r < FILM.rows; r++) if (!touch || r === rest.row) names.push(viewName(c, r))
    const away = (name: string) => { const [, c, r] = name.split('-').map(Number); return Math.abs(c - rest.column) + Math.abs(r - rest.row) * 3 }
    names.sort((a, b) => away(a) - away(b))
    const queue = [...PARTS.flatMap((item) => Array.from({ length: FILM.zoom }, (_, i) => `${item.id}-${two(i)}`)), ...names]
    const next = (): void => { const name = queue.shift(); if (name && !gone) file(name).catch(() => {}).then(next) }
    for (let i = 0; i < 6; i++) next()
  }, { threshold: 0.2 })
  near.observe(stage); inside.observe(stage)
  const resize = new ResizeObserver(wake)
  resize.observe(stage)
  // The picture slides sideways for close-ups; put the leader lines back on it once it has stopped.
  canvas.parentElement!.addEventListener('transitionend', wake)
  stage.addEventListener('pointerdown', down); stage.addEventListener('pointermove', move)
  stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up)
  return {
    choose(next) {
      part = next; Object.assign(goal, rest)
      if (next) for (let i = 0; i < FILM.zoom; i++) decode(`${next}-${two(i)}`)
      wake()
    },
    turn: (columns, rows) => { if (!part) turnBy(columns, rows) },
    dispose() {
      gone = true
      cancelAnimationFrame(request); window.clearTimeout(sharp); near.disconnect(); inside.disconnect(); resize.disconnect()
      canvas.parentElement!.removeEventListener('transitionend', wake)
      stage.removeEventListener('pointerdown', down); stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerup', up); stage.removeEventListener('pointercancel', up)
      small.forEach((bitmap) => bitmap.close()); small.clear(); files.clear()
    },
  }
}

/** The product on the dark ground, as on the portfolio's plate. Drag to turn it; a part moves the camera in. */
export function ProductFilm() {
  const stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), leaders = useRef<SVGSVGElement>(null), player = useRef<Player>(null)
  const [active, setActive] = useState<Part['id'] | null>(null)
  useEffect(() => {
    player.current = createPlayer(stage.current!, canvas.current!, leaders.current!)
    return () => { player.current?.dispose(); player.current = null }
  }, [])
  const choose = (id: Part['id'] | null) => {
    setActive(id); player.current?.choose(id)
    if (id) keepInView(stage.current, stage.current)
  }
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key]
    if (!step) return
    event.preventDefault(); player.current?.turn(step[0], step[1])
  }
  const column = (side: Part['side']) => <div className="cape-product__column">{PARTS.filter((part) => part.side === side).map((part) => <section key={part.id} className={active === part.id ? 'is-on' : active ? 'is-quiet' : ''}>
    <h4 data-part={part.id}><button type="button" aria-pressed={active === part.id} onClick={() => choose(active === part.id ? null : part.id)}><span>{part.id}</span>{part.title}</button></h4>
    {part.items.map((item) => <div key={item.art}><Art name={item.art} alt={item.alt} /><p>{item.name && <b>{item.name}</b>}{item.text}</p></div>)}
  </section>)}</div>
  return <div ref={stage} className={`cape-product ${active ? 'has-active' : ''}`} data-side={active === 'A' || active === 'B' ? 'left' : active === 'C' ? 'right' : undefined}>
    <div className="cape-product__view"><canvas ref={canvas} width="1600" height="1094" tabIndex={0} role="img" aria-label="CAPE, seen from behind. Drag or use the arrow keys to turn it" onKeyDown={key} /></div>
    {column('left')}{column('right')}
    <svg ref={leaders} className="cape-product__leaders" aria-hidden="true">{PARTS.map((part) => <g key={part.id}><path /><circle r="8" /></g>)}</svg>
    {!active && <p className="cape-product__hint">Drag to turn</p>}
    {active && <div className="cape-product__switch">
      <button type="button" onClick={() => choose(null)}>Whole product</button>
      {PARTS.map((part) => <button type="button" key={part.id} aria-pressed={active === part.id} onClick={() => choose(part.id)}>{part.id} {part.title}</button>)}
    </div>}
  </div>
}
