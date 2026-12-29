import { useEffect, useRef, useState } from 'react'
import { FIRST_DATE, LAST_DATE, formatDate, shiftDate } from './data'
import { covid } from '../../config/covid'

type Props = {
  from: string
  to: string
  date: string
  onRange: (from: string, to: string) => void
  onDate: (date: string) => void
  /** Resolves when the given date can be shown; playback waits for it instead of skipping frames. */
  prepare: (date: string) => Promise<unknown>
  onPlay?: () => void
}
const days = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / 86400000)

function DateField({ label, value, min, max, onCommit }: { label: string; value: string; min: string; max: string; onCommit: (value: string) => void }) {
  // The field keeps its own text while a date is being typed; only complete dates inside the range are used.
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => { if (input.current && input.current.value !== value) input.current.value = value }, [value])
  return <label className="covid-date"><span>{label}</span><input ref={input} type="date" defaultValue={value} min={min} max={max}
    onChange={(event) => { if (event.target.value >= min && event.target.value <= max) onCommit(event.target.value) }}
    onBlur={(event) => { event.target.value = value }} /></label>
}

export function Timeline({ from, to, date, onRange, onDate, prepare, onPlay }: Props) {
  const [playing, setPlaying] = useState(false)
  const live = useRef({ onDate, prepare, date })
  useEffect(() => { live.current = { onDate, prepare, date } })
  const length = Math.max(1, days(from, to))

  useEffect(() => {
    if (!playing) return
    let current = true
    const step = Math.max(1, Math.ceil(length / covid.playback.frames))
    const run = async () => {
      let at = days(from, live.current.date)
      while (current && at < length) {
        at = Math.min(at + step, length)
        for (let ahead = 1; ahead <= covid.playback.preload; ahead += 1) if (at + ahead * step <= length) live.current.prepare(shiftDate(from, at + ahead * step)).catch(() => {})
        const next = shiftDate(from, at)
        try { await Promise.all([live.current.prepare(next), new Promise((resolve) => setTimeout(resolve, covid.playback.frameMs))]) } catch { break }
        if (current) live.current.onDate(next)
      }
      if (current) setPlaying(false)
    }
    void run()
    return () => { current = false }
  }, [playing, from, length])

  const toggle = () => {
    if (!playing) { if (date >= to) onDate(from); onPlay?.() }
    setPlaying(!playing)
  }
  return <div className="covid-timeline">
    <button type="button" className="covid-play" onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
      <svg viewBox="0 0 24 24" aria-hidden="true">{playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M6 3l15 9-15 9z" />}</svg>
    </button>
    <DateField label="From" value={from} min={FIRST_DATE} max={shiftDate(to, -1)} onCommit={(value) => { setPlaying(false); onRange(value, to) }} />
    <label className="covid-track">
      <output>{formatDate(date)}</output>
      <input type="range" min={0} max={length} value={Math.min(length, Math.max(0, days(from, date)))} aria-label="Date shown" aria-valuetext={formatDate(date)}
        style={{ ['--done' as string]: `${(Math.max(0, days(from, date)) / length) * 100}%` }}
        onChange={(event) => { setPlaying(false); onDate(shiftDate(from, Number(event.target.value))) }} />
    </label>
    <DateField label="To" value={to} min={shiftDate(from, 1)} max={LAST_DATE} onCommit={(value) => { setPlaying(false); onRange(from, value) }} />
  </div>
}
