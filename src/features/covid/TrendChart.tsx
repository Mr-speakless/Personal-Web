import { useMemo, useState } from 'react'
import { formatDate, formatValue } from './data'
import { useReadout, useWidth } from './hooks'
import { Tooltip, type Pointer } from './RegionMap'

/** Validated for neighbouring lines on black (contrast and colour-blind separation). A region keeps its colour while selected. */
export const LINE_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263']
export const lineColor = (slot: number) => LINE_COLORS[slot] ?? '#8a8a8a'
export type Line = { name: string; color: string; values: (number | null)[]; dashed?: boolean }

function ticksFor(max: number) {
  if (!(max > 0)) return [0, 1]
  const rough = max / 4
  const base = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((n) => n * base).find((n) => n >= rough)!
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, i) => i * step)
}
const short = (value: number) => (value >= 1e6 ? `${value / 1e6}M` : value >= 1e4 ? `${value / 1e3}k` : value.toLocaleString('en-US', { maximumFractionDigits: 2 }))

export function TrendChart({ lines, dates, label, hovered, onHover, caption }: { lines: Line[]; dates: string[]; label: string; hovered: string | null; onHover: (name: string | null) => void; caption: (name: string) => string }) {
  const [box, width] = useWidth<HTMLDivElement>(860)
  const [at, setAt] = useState<{ index: number; pointer: Pointer } | null>(null)
  const [area, leave, cancel] = useReadout<SVGSVGElement>(at !== null, () => setAt(null))
  const narrow = width < 560
  const height = narrow ? 240 : 520
  const margin = { top: 16, right: narrow ? 8 : 150, bottom: 32, left: 52 }
  const inner = { width: Math.max(1, width - margin.left - margin.right), height: height - margin.top - margin.bottom }
  const ticks = useMemo(() => ticksFor(Math.max(0, ...lines.flatMap((line) => line.values.map((value) => value ?? 0)))), [lines])
  const top = ticks[ticks.length - 1]
  const x = (i: number) => margin.left + (inner.width * i) / Math.max(1, dates.length - 1)
  const y = (value: number) => margin.top + inner.height * (1 - value / top)
  const drawn = lines.map((line) => {
    let d = ''
    let pen = false
    // More points than pixels only slow the browser down.
    const step = Math.max(1, Math.floor(dates.length / Math.max(200, inner.width)))
    line.values.forEach((value, i) => {
      if (value === null) { pen = false; return }
      if (i % step && i !== line.values.length - 1) return
      d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(value).toFixed(1)}`
      pen = true
    })
    return { ...line, d, last: line.values[line.values.length - 1] ?? 0 }
  })
  // End labels: sorted by height, pushed apart, then pulled back inside the plot.
  const labels = [...drawn].sort((a, b) => b.last - a.last).map((line) => ({ line, y: y(line.last) }))
  labels.forEach((item, i) => { if (i) item.y = Math.max(item.y, labels[i - 1].y + 18) })
  for (let i = labels.length - 1; i >= 0; i -= 1) labels[i].y = Math.min(labels[i].y, i === labels.length - 1 ? margin.top + inner.height : labels[i + 1].y - 18)
  const years = dates.flatMap((date, i) => (i === 0 || date.endsWith('-01-01') ? [{ i, text: date.slice(0, 4) }] : [])).filter((tick, i, all) => i === all.length - 1 || x(all[i + 1].i) - x(tick.i) > 44)
  const index = at ? Math.min(at.index, dates.length - 1) : null

  const show = (event: React.PointerEvent<SVGSVGElement>) => {
    const plot = event.currentTarget.getBoundingClientRect()
    const ratio = (event.clientX - plot.left - margin.left) / inner.width
    setAt({ index: Math.round(Math.min(1, Math.max(0, ratio)) * (dates.length - 1)), pointer: { x: event.clientX - plot.left, y: Math.min(event.clientY - plot.top, 160), width } })
  }
  return <div className="covid-trend" ref={box}>
    <svg width={width} height={height} role="img" aria-label={label} ref={area}
      onPointerDown={show} onPointerMove={show} onPointerLeave={leave} onPointerCancel={cancel}>
      {ticks.map((tick) => <g key={tick}><line x1={margin.left} x2={margin.left + inner.width} y1={y(tick)} y2={y(tick)} className="covid-trend__grid" /><text x={margin.left - 10} y={y(tick) + 4} textAnchor="end">{short(tick)}</text></g>)}
      {years.map(({ i, text }) => <g key={i}><line x1={x(i)} x2={x(i)} y1={margin.top + inner.height} y2={margin.top + inner.height + 6} className="covid-trend__tick" /><text x={x(i)} y={height - 8} textAnchor={i === 0 ? 'start' : 'middle'}>{text}</text></g>)}
      {index !== null && <line x1={x(index)} x2={x(index)} y1={margin.top} y2={margin.top + inner.height} className="covid-trend__cursor" />}
      {drawn.map((line) => <path key={line.name} d={line.d} stroke={line.color} strokeDasharray={line.dashed ? '4 4' : undefined} opacity={hovered && hovered !== line.name && lines.some((item) => item.name === hovered) ? 0.25 : 1} />)}
      {index !== null && drawn.map((line) => (line.values[index] === null || line.values[index] === undefined ? null : <circle key={line.name} cx={x(index)} cy={y(line.values[index]!)} r="4" fill={line.color} />))}
      {!narrow && labels.map(({ line, y: top }) => <g key={line.name} onPointerEnter={() => onHover(line.name)} onPointerLeave={() => onHover(null)}>
        <path d={`M${margin.left + inner.width + 2} ${y(line.last)}L${margin.left + inner.width + 14} ${top}`} stroke={line.color} className="covid-trend__leader" />
        <text x={margin.left + inner.width + 18} y={top + 4} className="covid-trend__name">{caption(line.name).length > 19 ? `${caption(line.name).slice(0, 18)}…` : caption(line.name)}</text>
      </g>)}
    </svg>
    {narrow && <div className="covid-values" aria-live="off"><p>{formatDate(dates[index ?? dates.length - 1])}</p>
      <ul>{drawn.map((line) => <li key={line.name}><i style={{ background: line.color }} /><span>{caption(line.name)}</span><span>{formatValue(line.values[index ?? line.values.length - 1] ?? null)}</span></li>)}</ul>
    </div>}
    {!narrow && at && index !== null && <Tooltip pointer={at.pointer}><b>{formatDate(dates[index])}</b>
      {[...drawn].sort((a, b) => (b.values[index] ?? -1) - (a.values[index] ?? -1)).map((line) => <span key={line.name} className="covid-tip__row"><i style={{ background: line.color }} />{caption(line.name)}<span>{formatValue(line.values[index] ?? null)}</span></span>)}
    </Tooltip>}
  </div>
}
