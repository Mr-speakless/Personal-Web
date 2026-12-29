import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { keepInView } from './keepInView'

const SITES = [
  { name: 'Neck', id: 'neck', r: 88, start: 24 },
  { name: 'Shoulder', id: 'shoulder', r: 72, start: -20 },
  { name: 'Back', id: 'back', r: 56, start: -28 },
] as const
/** `time` is min:sec:hundredths. The 4th is the day shown in the portfolio; bar heights are read off it. The other days' shares are sample data. */
const DAYS: { label: string; suffix: string; time: string; share: [number, number, number] }[] = [
  { label: '1', suffix: 'st', time: '08:24:10', share: [22, 41, 38] },
  { label: '2', suffix: 'nd', time: '10:52:41', share: [30, 48, 52] },
  { label: '3', suffix: 'rd', time: '06:55:08', share: [18, 36, 29] },
  { label: '4', suffix: 'th', time: '12:35:34', share: [35, 60, 58] },
  { label: '5', suffix: 'th', time: '10:31:20', share: [41, 52, 47] },
  { label: '6', suffix: 'th', time: '12:20:47', share: [46, 63, 55] },
  { label: '7', suffix: 'th', time: '17:26:05', share: [64, 78, 71] },
  { label: '8', suffix: 'th', time: '14:50:52', share: [57, 72, 66] },
]
const TOP = 20
const minutes = (time: string) => { const [m, s] = time.split(':').map(Number); return m + s / 60 }
const LENGTH = 100

/** Counts from the last value to the new one. */
function useCount(target: number, ms = 600) {
  const [value, setValue] = useState(target)
  const shown = useRef(target)
  useEffect(() => {
    const from = shown.current, begin = performance.now(), quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let request = requestAnimationFrame(function step(now) {
      const t = quick ? 1 : Math.min(1, (now - begin) / ms)
      shown.current = from + (target - from) * (1 - (1 - t) ** 3)
      setValue(shown.current)
      if (t < 1) request = requestAnimationFrame(step)
    })
    return () => cancelAnimationFrame(request)
  }, [target, ms])
  return Math.round(value)
}
function Share({ name, id, value }: { name: string; id: string; value: number }) {
  return <li><i className={`is-${id}`} />{name}<span>{useCount(value)}%</span></li>
}

/** The app's practice record, playable: pick a day and the time, the rings and the shares follow. */
export function PracticeRecord() {
  const [active, setActive] = useState(3)
  const bars = useRef<HTMLDivElement>(null)
  const day = DAYS[active]
  const go = (next: number) => {
    setActive(Math.min(DAYS.length - 1, Math.max(0, next)))
    const panel = bars.current?.closest('figure')?.firstElementChild
    keepInView(panel, panel)
  }
  const key = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!step) return
    event.preventDefault()
    const next = Math.min(DAYS.length - 1, Math.max(0, active + step))
    go(next); bars.current?.querySelectorAll('button')[next].focus()
  }
  const place = (active + 0.5) / DAYS.length * 100
  return <figure className="cape-col cape-practising">
    <div>
      <section>
        <h4>Total practicing time: 7.2 hours</h4>
        <div className="cape-practising__plot">
          {[20, 15, 10, 5, 0].map((min) => <span key={min} className={min ? '' : 'is-zero'} style={{ top: `${(1 - min / TOP) * 100}%` }}><b>{min} min</b></span>)}
          <div ref={bars} role="group" aria-label="Day" onKeyDown={key}>
            {DAYS.map((item, i) => <button type="button" key={item.label} aria-pressed={i === active} aria-label={`${item.label}${item.suffix}, ${item.time}`} onClick={() => go(i)}>
              <i style={{ height: `${minutes(item.time) / TOP * 100}%` }} /><em>{item.label}<sup>{item.suffix}</sup></em>
            </button>)}
            <output style={{ left: `${place}%`, bottom: `${minutes(day.time) / TOP * 100}%` }}>{day.time}</output>
          </div>
        </div>
      </section>
      <aside aria-live="polite">
        <p><button type="button" aria-label="Previous day" disabled={active === 0} onClick={() => go(active - 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4L6 10L12 16" /></svg></button>
          <strong>{day.label}<sup>{day.suffix}</sup></strong>
          <button type="button" aria-label="Next day" disabled={active === DAYS.length - 1} onClick={() => go(active + 1)}><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4L14 10L8 16" /></svg></button></p>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <image href="/assets/figma/cape/ring-track.webp" width="200" height="200" />
          {SITES.map((site, i) => <g key={site.id}>
            <mask id={`cape-ring-${site.id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200"><circle cx="100" cy="100" r={site.r} pathLength={LENGTH} transform={`rotate(${site.start - 90} 100 100)`} style={{ strokeDasharray: `${day.share[i]} ${LENGTH}` }} /></mask>
            <image href={`/assets/figma/cape/ring-${site.id}.webp`} width="200" height="200" mask={`url(#cape-ring-${site.id})`} />
          </g>)}
        </svg>
        <ul>{SITES.map((site, i) => <Share key={site.id} name={site.name} id={site.id} value={day.share[i]} />)}</ul>
      </aside>
    </div>
    <figcaption>A recording function tracks the user&apos;s progress in developing healthier habits.</figcaption>
  </figure>
}
