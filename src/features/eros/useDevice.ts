import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'

export type Phase = 'tight' | 'loosen' | 'loose' | 'tighten'

/** Simulation of the Arduino sketch. Times are in milliseconds. */
export const DEVICE = {
  /** Muscle level above which the sketch decides "chewing" (same number as the Arduino code). */
  threshold: 7000,
  /** Full scale of the muscle-level plot. */
  maxLevel: 10000,
  /** Servo travel 0 to 180 degrees. The real device takes 5000; shortened so visitors are not kept waiting. */
  travelMs: 2600,
  /** Before a visitor presses the button, chewing switches on and off by itself at this interval. */
  autoMs: 5200,
  /** Samples kept for the plot; one sample per frame of `frameMs`. */
  samples: 72,
  frameMs: 40,
}

type Device = { chewing: boolean; phase: Phase; angle: number; levels: number[] }
const START: Device = { chewing: false, phase: 'tight', angle: 0, levels: Array(DEVICE.samples).fill(900) }

/** Like the sketch's loop(): a movement that has started always finishes before the level is read again. */
function step(now: Device, dt: number, time: number): Device {
  const last = now.levels[now.levels.length - 1]
  const goal = now.chewing ? 8500 + Math.sin(time / 90) * 900 + Math.sin(time / 37) * 500 : 900 + Math.sin(time / 70) * 260
  const level = last + (goal - last) * 0.3
  const levels = [...now.levels.slice(1), level]
  const travel = (dt / DEVICE.travelMs) * 180
  let { phase, angle } = now
  if (phase === 'loosen') { angle = Math.min(180, angle + travel); if (angle === 180) phase = 'loose' }
  else if (phase === 'tighten') { angle = Math.max(0, angle - travel); if (angle === 0) phase = 'tight' }
  else if (level > DEVICE.threshold) phase = angle === 180 ? 'loose' : 'loosen'
  else phase = angle === 0 ? 'tight' : 'tighten'
  return { ...now, phase, angle, levels }
}

/** Runs only while `area` is on screen. */
export function useDevice(area: RefObject<HTMLElement | null>) {
  const [device, setDevice] = useState(START)
  const auto = useRef(true)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) auto.current = false
    let frame = 0, last = 0, autoAt = 0
    const tick = (time: number) => {
      frame = requestAnimationFrame(tick)
      if (time - last < DEVICE.frameMs) return
      const dt = Math.min(time - last, 100)
      last = time
      if (!autoAt) autoAt = time + 1200
      const flip = auto.current && time > autoAt
      if (flip) autoAt = time + DEVICE.autoMs
      setDevice((now) => step(flip ? { ...now, chewing: !now.chewing } : now, reduced ? DEVICE.travelMs : dt, time))
    }
    const observer = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame)
      if (entry.isIntersecting) frame = requestAnimationFrame(tick)
    })
    observer.observe(area.current!)
    return () => { observer.disconnect(); cancelAnimationFrame(frame) }
  }, [area])

  const toggle = useCallback(() => { auto.current = false; setDevice((now) => ({ ...now, chewing: !now.chewing })) }, [])
  return { device, toggle }
}
