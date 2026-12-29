import { useMemo, useState } from 'react'
import { LAST_DATE, FIRST_DATE, formatDate, formatValue, keyOf, loadFrame, loadLevel, loadSeries, seriesValues, shiftDate, valueOf, type Mode, type Path } from './data'
import { nounFor } from './Dashboard'
import { useLoaded, useNear, useReadout } from './hooks'
import { Legend, Notice, RegionMap, Tooltip, type Pointer } from './RegionMap'
import { buildScale } from './scale'

const DEATHS: Mode = { metric: 'deaths', time: 'to-date', per: 'per-100k' }

async function loadPlace(path: Path) {
  const [level, frame] = await Promise.all([loadLevel(path), loadFrame(path, LAST_DATE)])
  return { level, frame }
}

/** The same count twice: as a total and per 100k people. Hovering one map marks the country on both. */
export function ScalePair() {
  const [ref, near] = useNear<HTMLDivElement>()
  const [hovered, setHovered] = useState<string | null>(null)
  const world = useLoaded(near ? 'world' : null, () => loadPlace([]))
  const sides = useMemo(() => (['total', 'per-100k'] as const).map((per) => {
    const values = new Map<string, number | null>()
    if (world.value) for (const region of world.value.level.regions) if (world.value.frame.has(region.name)) values.set(region.name, valueOf(region, world.value.frame, { ...DEATHS, per }))
    return { per, values, scale: buildScale([...values.values()]), top: [...values].filter(([, value]) => value !== null).sort((a, b) => b[1]! - a[1]!).slice(0, 5) }
  }), [world.value])
  return <div className="story-media covid-pair" ref={ref}>{sides.map(({ per, values, scale, top }) => <figure key={per} className="frame">
    <figcaption>{per === 'total' ? 'Total deaths' : 'Deaths per 100k people'}</figcaption>
    {world.error ? <Notice text={world.error} onRetry={world.retry} /> : near && <RegionMap path={[]} label={`World map, ${per === 'total' ? 'total deaths' : 'deaths per 100k people'} to ${formatDate(LAST_DATE)}`} values={values} scale={scale} hovered={hovered} onHover={setHovered} />}
    <Legend scale={scale} />
    <ol>{top.map(([name, value]) => <li key={name} className={hovered === name ? 'is-hovered' : undefined} onPointerEnter={() => setHovered(name)} onPointerLeave={() => setHovered(null)}><span>{name}</span><span>{formatValue(value)}</span></li>)}</ol>
  </figure>)}</div>
}

const DESCENT: Path[] = [[], ['United States'], ['United States', 'New York'], ['United States', 'New York', 'New York City'], ['United States', 'New York', 'New York City', 'Queens']]

/** One path from the world to the zip codes of Queens, with the range hidden behind each average. */
export function Descent() {
  const [ref, near] = useNear<HTMLDivElement>()
  const [step, setStep] = useState(0)
  const [hovered, setHovered] = useState<string | null>(null)
  const places = useLoaded(near ? 'descent' : null, () => Promise.all(DESCENT.map(loadPlace)))
  const levels = useMemo(() => places.value?.map(({ level, frame }) => {
    const values = new Map<string, number | null>()
    for (const region of level.regions) if (frame.has(region.name)) values.set(region.name, valueOf(region, frame, DEATHS))
    const ranked = [...values].filter(([, value]) => value !== null).sort((a, b) => a[1]! - b[1]!)
    return { level, values, scale: buildScale([...values.values()]), low: ranked[0], high: ranked[ranked.length - 1] }
  }), [places.value])
  const path = DESCENT[step]
  const shown = levels?.[step]
  const named = ([name]: [string, number | null], index: number) => { const caption = levels?.[index].level.byName.get(name)?.caption; return caption ? `${name} ${caption}` : name }
  return <div className="story-media covid-descent frame" ref={ref}>
    <div className="covid-descent__steps">{DESCENT.map((place, i) => {
      const data = levels?.[i]
      return <button type="button" key={keyOf(place)} aria-pressed={i === step} onClick={() => { setStep(i); setHovered(null) }}>
        <b>{place[place.length - 1] ?? 'World'}</b><span>{data ? `${data.values.size} ${nounFor(place)}` : '…'}</span>
        {data?.high && <><span>Highest</span><span>{named(data.high, i)}, {formatValue(data.high[1])}</span><span>Lowest</span><span>{named(data.low, i)}, {formatValue(data.low[1])}</span></>}
      </button>
    })}</div>
    <div className="covid-descent__map">
      {places.error ? <Notice text={places.error} onRetry={places.retry} /> : !shown ? <Notice text="Loading…" /> : <>
        <RegionMap path={path} label={`${path[path.length - 1] ?? 'World'}, deaths per 100k people to ${formatDate(LAST_DATE)}`} values={shown.values} scale={shown.scale} hovered={hovered} onHover={setHovered} hint={(name) => shown.level.byName.get(name)?.caption ?? ''} />
        <Legend scale={shown.scale} />
      </>}
    </div>
  </div>
}

const COUNTRIES = ['Peru', 'United States', 'Brazil', 'Italy', 'United Kingdom', 'Russia', 'South Africa', 'Germany', 'New Zealand', 'Japan', 'South Korea', 'India']
const THRESHOLD = 100

/** Twelve countries on one calendar: weekly deaths per 100k, ordered by when each reached 100 deaths per 100k. */
export function Waves() {
  const [ref, near] = useNear<HTMLDivElement>()
  const [hover, setHover] = useState<{ row: number; week: number; pointer: Pointer } | null>(null)
  const [area, leave, cancel] = useReadout<HTMLDivElement>(hover !== null, () => setHover(null))
  const data = useLoaded(near ? 'waves' : null, async () => {
    const world = await loadLevel([])
    const weeks: string[] = []
    for (let day = shiftDate(FIRST_DATE, 7); day <= LAST_DATE; day = shiftDate(day, 7)) weeks.push(day)
    const rows = await Promise.all(COUNTRIES.map(async (name) => {
      const series = await loadSeries([], name)
      const population = world.byName.get(name)!.population
      const reached = series.find((item) => (item.deaths / population) * 100000 >= THRESHOLD)?.date ?? null
      return { name, reached, total: ((series.at(-1)?.deaths ?? 0) / population) * 100000, weekly: seriesValues(series, population, { ...DEATHS, time: 'on-day' }, weeks).map((value) => (value ?? 0) * 7) }
    }))
    rows.sort((a, b) => (a.reached ?? `9${String(1e4 - a.total).padStart(9, '0')}`).localeCompare(b.reached ?? `9${String(1e4 - b.total).padStart(9, '0')}`))
    return { weeks, rows, scale: buildScale(rows.flatMap((row) => row.weekly.filter((value) => value >= 0.05))) }
  })
  const value = data.value
  const show = (event: React.PointerEvent<SVGSVGElement>, row: number, weeks: number) => {
    const box = event.currentTarget.getBoundingClientRect()
    const outer = event.currentTarget.closest('.covid-waves')!.getBoundingClientRect()
    setHover({ row, week: Math.max(0, Math.min(weeks - 1, Math.floor(((event.clientX - box.left) / box.width) * weeks))), pointer: { x: event.clientX - outer.left, y: event.clientY - outer.top, width: outer.width } })
  }
  const cell = hover && value ? value.rows[hover.row] : null
  return <div className="story-media covid-waves frame" ref={ref}>
    {data.error ? <Notice text={data.error} onRetry={data.retry} /> : !value ? <Notice text="Loading…" /> : <>
      <div className="covid-waves__row covid-waves__head"><span>Country</span><div>{value.weeks.map((week, i) => (i === 0 || week.slice(0, 4) !== value.weeks[i - 1].slice(0, 4) ? <span key={week} style={{ left: `${(i / value.weeks.length) * 100}%` }}>{week.slice(0, 4)}</span> : null))}</div><span>{THRESHOLD} per 100k reached</span></div>
      <div className="covid-waves__plot" ref={area} onPointerLeave={leave} onPointerCancel={cancel}>
        {value.rows.map((row, r) => <div className="covid-waves__row" key={row.name}>
          <span>{row.name}</span>
          <svg viewBox={`0 0 ${value.weeks.length} 10`} preserveAspectRatio="none" role="img" aria-label={`${row.name}: ${row.reached ? `reached ${THRESHOLD} deaths per 100k on ${formatDate(row.reached)}` : `stayed below ${THRESHOLD} deaths per 100k`}`}
            onPointerDown={(event) => show(event, r, value.weeks.length)} onPointerMove={(event) => show(event, r, value.weeks.length)}>
            {row.weekly.map((amount, i) => <rect key={i} x={i} y="0" width="1.04" height="10" fill={amount < 0.05 ? '#161616' : value.scale?.colorOf(amount) ?? '#161616'} />)}
            {row.reached && <rect className="covid-waves__mark" x={(Date.parse(row.reached) - Date.parse(FIRST_DATE)) / 604800000} y="0" width=".7" height="10" />}
          </svg>
          <span>{row.reached ? formatDate(row.reached) : 'Not reached'}</span>
        </div>)}
      </div>
      <Legend scale={value.scale} note="Deaths per 100k people in one week. The orange line marks 100 deaths per 100k to date." />
      {hover && cell && <Tooltip pointer={hover.pointer}><b>{cell.name}</b><span>{formatValue(cell.weekly[hover.week])}</span><em>Week to {formatDate(value.weeks[hover.week])}</em></Tooltip>}
    </>}
  </div>
}
