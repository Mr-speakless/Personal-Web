import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { Art } from './Art'

/** First session's curve from the portfolio file (Vector 2537), on a 341 × 67 box: the parts above the standard line, and the outline. */
const ABOVE = 'M145.418 13.0145C134.756 13.0145 126.632 16.8738 118.827 20.6552H200.247C185.087 17.013 166.285 13.0145 145.418 13.0145ZM54.1475 6.72201C39.6709 1.84955 13.7377 -0.46933 0.5 0.879046V20.6552H75.7161C69.0262 15.7734 62.9549 9.68633 54.1475 6.72201Z'
const CURVE = 'M0.5 0.879C13.738 -0.469 39.671 1.85 54.148 6.722C62.955 9.686 69.026 15.773 75.716 20.655C81.198 24.656 87.096 27.847 95.254 27.847C104.129 27.847 111.331 24.287 118.827 20.655C126.632 16.874 134.756 13.015 145.418 13.015C166.285 13.015 185.087 17.013 200.247 20.655C212.926 23.701 223.058 26.498 229.721 26.498C244.352 26.498 254.803 22.903 271.525 22.903C288.246 22.903 319.598 27.847 340.5 42.679'
const BOX = { width: 341, height: 67 }
/** Minute of each photo and where it stands, 0–1 across. Photos and chart share this axis. */
const PHOTOS = [4, 8, 10, 14, 18, 24, 30].map((min, i) => ({ min, x: 0.081 + i * 0.1365 }))
const nearest = (x: number) => PHOTOS.reduce((best, photo, i) => Math.abs(photo.x - x) < Math.abs(PHOTOS[best].x - x) ? i : best, 0)

const Axis = ({ active }: { active: number }) => <ol aria-hidden="true">{PHOTOS.map(({ min, x }, i) => <li key={min} className={i === active ? 'is-on' : ''} style={{ left: `${x * 100}%` }}>{min}<span> min</span></li>)}</ol>

/** One session, twice: seven photos and the curve, on one axis. Move along either and both follow; the nearest person steps forward. */
export function PostureRecord() {
  const curve = useRef<SVGPathElement>(null)
  const [heights, setHeights] = useState<number[]>([])
  const [x, setX] = useState(PHOTOS[3].x)
  useEffect(() => {
    // Height of the curve at every percent of the width.
    const path = curve.current!, total = path.getTotalLength(), points = Array.from({ length: 401 }, (_, i) => path.getPointAtLength(total * i / 400))
    setHeights(Array.from({ length: 101 }, (_, i) => points.reduce((best, p) => Math.abs(p.x - i / 100 * BOX.width) < Math.abs(best.x - i / 100 * BOX.width) ? p : best).y / BOX.height))
  }, [])
  const active = nearest(x)
  const at = x * 100, low = Math.floor(at), y = heights.length ? heights[low] + (heights[Math.min(100, low + 1)] - heights[low]) * (at - low) : 0
  const move = (event: PointerEvent<HTMLElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    setX(Math.min(1, Math.max(0, (event.clientX - box.left) / box.width)))
  }
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    setX(PHOTOS[Math.min(PHOTOS.length - 1, Math.max(0, active + step))].x)
  }
  const cursor = <><svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" aria-hidden="true"><path d={CURVE} /></svg><i style={{ left: `${at}%`, top: `calc(var(--top) + var(--tall) * ${y})` }} /></>
  return <div className="cape-col cape-record">
    <figure className="cape-record__strip" onPointerMove={move} onPointerDown={move}>
      <div tabIndex={0} role="slider" aria-label="Moment of the session" aria-valuemin={PHOTOS[0].min} aria-valuemax={30} aria-valuenow={PHOTOS[active].min} aria-valuetext={`${PHOTOS[active].min} minutes`} onKeyDown={key}>
        <Art name="record" alt="Seven sitting postures from one 30-minute session, sinking lower over time" />
        {PHOTOS.map(({ min }, i) => <img key={min} className={i === active ? 'is-on' : ''} src={`/assets/figma/cape/record-${i + 1}.webp`} width="1172" height="440" alt="" loading="lazy" />)}
        {cursor}
      </div>
      <Axis active={active} />
    </figure>
    <figure className="cape-record__chart" onPointerMove={move} onPointerDown={move}>
      <div>
        <svg viewBox={`0 0 ${BOX.width} ${BOX.height}`} preserveAspectRatio="none" role="img" aria-label="Sitting height over 30 minutes: it starts above the standard line and sinks below it">
          <path className="is-ground" d={`${CURVE}V67H0.5Z`} /><path className="is-above" d={ABOVE} />
          <line x1="0" x2="341" y1="20.66" y2="20.66" /><path ref={curve} className="is-hidden" d={CURVE} />
        </svg>
        {cursor}
        <span className="is-height">Height</span><span style={{ left: '66%', top: '14%' }}>Proper posture</span><span style={{ left: '66%', top: '74%' }}>Improper posture</span><span className="is-standard">Standard</span>
      </div>
      <Axis active={active} />
    </figure>
  </div>
}
