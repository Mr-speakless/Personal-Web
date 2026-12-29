import { memo, useMemo, useRef, useState } from 'react'
import { formatValue, hasMap, keyOf, loadMap, type MapFile, type Path } from './data'
import { useLoaded, useReadout } from './hooks'
import { ZERO_COLOR, type Scale } from './scale'

export type Pointer = { x: number; y: number; width: number }
type Props = {
  path: Path
  label: string
  /** Region names this map may colour, with their value. */
  values: Map<string, number | null>
  scale: Scale | null
  outlined?: ReadonlySet<string>
  /** When set, only these regions are coloured. */
  focus?: ReadonlySet<string>
  hovered: string | null
  onHover: (name: string | null) => void
  onPick?: (name: string) => void
  /** When set, a finger only marks a region (or none) instead of picking it: on a phone, looking comes before opening. */
  onTap?: (name: string | null) => void
  /** Second line of the tooltip. */
  hint?: (name: string) => string
}

const Shapes = memo(function Shapes({ map, fills }: { map: MapFile; fills: (string | null)[] }) {
  return <>{map.shapes.map((shape, i) => <path key={i} d={shape.d} data-region={shape.region} fill={fills[i] ?? 'url(#covid-no-data)'} className={shape.region ? 'is-region' : undefined} />)}</>
})

/** One map level. Regions are bound to outlines when the map files are built, see scripts/build-covid-maps.mjs. */
export function RegionMap({ path, label, values, scale, outlined, focus, hovered, onHover, onPick, onTap, hint }: Props) {
  const key = keyOf(path)
  const map = useLoaded(hasMap(path) ? key : null, () => loadMap(path))
  const [pointer, setPointer] = useState<Pointer | null>(null)
  const touch = useRef(false)
  const [area, leave, cancel] = useReadout<HTMLDivElement>(pointer !== null, () => { setPointer(null); onHover(null) })
  const shapes = map.loadedKey === key ? map.value : undefined
  const fills = useMemo(() => shapes?.shapes.map(({ region }) => {
    if (!region || !values.has(region)) return null
    if (focus && !focus.has(region)) return '#0b0b0b'
    return scale ? scale.colorOf(values.get(region) ?? null) : values.get(region) === null ? null : ZERO_COLOR
  }) ?? [], [shapes, values, scale, focus])

  if (map.error) return <Notice text={map.error} onRetry={map.retry} />
  const regionAt = (event: React.PointerEvent | React.MouseEvent) => {
    const name = (event.target as Element).getAttribute('data-region')
    return name && values.has(name) ? name : null
  }
  /** Small countries are smaller than a fingertip, so a near miss counts too. */
  const regionNear = (event: React.MouseEvent) => {
    for (const reach of [0, 6, 12]) for (let i = 0; i < 8; i += 1) {
      const name = document.elementFromPoint(event.clientX + reach * Math.cos((i * Math.PI) / 4), event.clientY + reach * Math.sin((i * Math.PI) / 4))?.getAttribute('data-region')
      if (name && values.has(name)) return name
    }
    return null
  }
  const show = (event: React.PointerEvent<SVGSVGElement>) => {
    touch.current = event.pointerType === 'touch'
    if (touch.current && onTap) return
    const box = event.currentTarget.parentElement!.getBoundingClientRect()
    setPointer({ x: event.clientX - box.left, y: event.clientY - box.top, width: box.width })
    onHover(regionAt(event))
  }
  return <div className="covid-map" ref={area}>
    {shapes && <svg viewBox={`0 0 ${shapes.size.join(' ')}`} role="img" aria-label={label}
      onPointerDown={show} onPointerMove={show} onPointerLeave={leave} onPointerCancel={cancel}
      onClick={(event) => { if (touch.current && onTap) return onTap(regionNear(event)); const name = regionAt(event); if (name) onPick?.(name) }}
      style={onPick ? { cursor: hovered && pointer ? 'pointer' : undefined } : undefined}>
      <defs><pattern id="covid-no-data" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#000" /><path d="M0 0V6" stroke="#4a4a4a" strokeWidth="1.5" /></pattern></defs>
      <g><Shapes map={shapes} fills={fills} /></g>
      <g className="covid-map__outlines">
        {outlined && shapes.shapes.filter(({ region }) => region && outlined.has(region)).map(({ d }, i) => <path key={i} d={d} />)}
        {hovered && shapes.shapes.filter(({ region }) => region === hovered).map(({ d }, i) => <path key={`hover-${i}`} d={d} className="is-hovered" />)}
      </g>
    </svg>}
    {pointer && hovered && values.has(hovered) && <Tooltip pointer={pointer}><b>{hovered}</b><span>{formatValue(values.get(hovered) ?? null)}</span>{hint && <em>{hint(hovered)}</em>}</Tooltip>}
  </div>
}

export function Tooltip({ pointer, children }: { pointer: Pointer; children: React.ReactNode }) {
  const left = pointer.x > pointer.width / 2
  return <div className="covid-tip" style={{ top: pointer.y + 16, ...(left ? { right: pointer.width - pointer.x + 16 } : { left: pointer.x + 16 }) }}>{children}</div>
}

export function Notice({ text, onRetry }: { text: string; onRetry?: () => void }) {
  return <div className="covid-notice" role="status"><p>{text}</p>{onRetry && <button type="button" className="covid-button" onClick={onRetry}>Try again</button>}</div>
}

/** Class swatches with their breaks, plus zero and no data. */
export function Legend({ scale, note, noData }: { scale: Scale | null; note?: string; noData?: boolean }) {
  return <div className="covid-legend">
    <ul>
      <li><i style={{ background: ZERO_COLOR }} />0</li>
      {scale?.colors.map((color, i) => <li key={color}><i style={{ background: color }} />{scale.breaks.length === 0 ? (scale.low === scale.high ? formatValue(scale.low) : `${formatValue(scale.low)} – ${formatValue(scale.high)}`)
        : i === 0 ? `< ${formatValue(scale.breaks[0])}` : i === scale.breaks.length ? `≥ ${formatValue(scale.breaks[i - 1])}` : `${formatValue(scale.breaks[i - 1])} – ${formatValue(scale.breaks[i])}`}</li>)}
      {noData && <li><i className="is-empty" />No data</li>}
    </ul>
    {note && <p>{note}</p>}
  </div>
}

/** Stands in for the map where the outlines do not match the way the data is split (France, Denmark, New Zealand). */
export function Ranking({ values, scale, hovered, onHover, onPick }: { values: [string, number | null][]; scale: Scale | null; hovered: string | null; onHover: (name: string | null) => void; onPick: (name: string) => void }) {
  const rows = values.filter(([, value]) => value !== null).sort((a, b) => b[1]! - a[1]!).slice(0, 14)
  const top = Math.max(...rows.map(([, value]) => value!), 1e-9)
  return <div className="covid-ranking">{rows.map(([name, value]) => <button type="button" key={name} className={hovered === name ? 'is-hovered' : undefined} onPointerEnter={() => onHover(name)} onPointerLeave={() => onHover(null)} onClick={() => onPick(name)}>
    <span>{name}</span><i><b style={{ width: `${(value! / top) * 100}%`, background: scale?.colorOf(value) ?? ZERO_COLOR }} /></i><span>{formatValue(value)}</span>
  </button>)}</div>
}
