import { useEffect, useMemo, useRef, useState } from 'react'
import { covid } from '../../config/covid'
import { FIRST_DATE, LAST_DATE, formatDate, formatValue, hasMap, keyOf, loadFrame, loadLevel, loadSeries, loadWhole, modeLabel, readyFrame, seriesValues, shiftDate, valueOf, type Frame, type Mode, type Path, type Series } from './data'
import { useLoaded } from './hooks'
import { Legend, Notice, Ranking, RegionMap } from './RegionMap'
import { RegionPicker, type Sort } from './RegionPicker'
import { buildScale } from './scale'
import { Timeline } from './Timeline'
import { lineColor, TrendChart, type Line } from './TrendChart'

export function nounFor(path: Path) {
  if (path.length === 0) return 'countries'
  if (path[0] !== 'United States') return 'regions'
  return ['states', 'counties', 'boroughs', 'zip codes'][path.length - 1]
}

/** A pair of which exactly one applies. `view` picks the kind of chart; the others only change what is counted. */
function Choice<T extends string>({ label, value, options, onChange, kind = 'measure' }: { label: string; value: T; options: [T, string][]; onChange: (value: T) => void; kind?: 'view' | 'measure' }) {
  return <div className={`covid-choice covid-choice--${kind}`} role="group" aria-label={label}>{options.map(([key, text]) => <button type="button" key={key} aria-pressed={key === value} onClick={() => onChange(key)}>{text}</button>)}</div>
}

/**
 * World / United States / New York. Earlier steps lead back up; the last one is a menu that switches to a place next to it,
 * and a second menu opens a place inside it. Each menu is a native select laid over its label, so the label sets the width.
 */
function PlacePath({ path, inside, onGo }: { path: Path; inside: string[]; onGo: (path: Path) => void }) {
  const above = path.slice(0, -1)
  const parent = useLoaded(path.length ? keyOf(above) : null, () => loadLevel(above))
  const beside = parent.value?.regions.filter((region) => region.children).map((region) => region.name) ?? []
  const last = path[path.length - 1]
  const menu = (label: string, text: string, names: string[], value: string, open: (name: string) => void) => <span className="covid-path__menu">
    <span aria-hidden="true">{text}</span>
    <select aria-label={label} value={value} onChange={(event) => open(event.target.value)}>
      {!value && <option value="" disabled>{text}</option>}
      {[...names].sort((a, b) => a.localeCompare(b)).map((name) => <option key={name}>{name}</option>)}
    </select>
  </span>
  return <nav className="covid-path" aria-label="Place">
    {['World', ...above].slice(0, path.length).map((name, i) => <span key={`${i}-${name}`}><button type="button" onClick={() => onGo(path.slice(0, i))}>{name}</button><i aria-hidden="true">/</i></span>)}
    <span aria-current="page">{last && beside.length > 1 ? menu(`Switch from ${last}`, last, beside, last, (name) => onGo([...above, name])) : last ?? 'World'}</span>
    {inside.length > 0 && <span className="covid-path__next"><i aria-hidden="true">/</i>{menu(`Open one of the ${nounFor(path)}`, `Open a ${singular[nounFor(path)]}`, inside, '', (name) => onGo([...path, name]))}</span>}
  </nav>
}

const singular: Record<string, string> = { countries: 'country', states: 'state', counties: 'county', boroughs: 'borough', regions: 'region', 'zip codes': 'zip code' }

const sampleDates = (from: string, to: string) => {
  const length = (Date.parse(to) - Date.parse(from)) / 86400000
  const count = Math.min(covid.scaleSamples, length + 1)
  return Array.from({ length: count }, (_, i) => shiftDate(to, -Math.round((length * i) / count)))
}

export function Dashboard() {
  const [view, setView] = useState<'map' | 'lines'>('map')
  const [mode, setMode] = useState<Mode>({ metric: 'cases', time: 'to-date', per: 'per-100k' })
  const [path, setPath] = useState<Path>([])
  const [range, setRange] = useState({ from: FIRST_DATE, to: LAST_DATE })
  const [date, setDate] = useState(LAST_DATE)
  const [sort, setSort] = useState<{ by: Sort; ascending: boolean }>({ by: 'total', ascending: false })
  /** Selection per level, so opening a level and coming back changes nothing. */
  const [selections, setSelections] = useState<Record<string, (string | null)[]>>({})
  const [coloured, setColoured] = useState<'all' | 'selected'>('all')
  const [fit, setFit] = useState<'date' | 'period'>('date')
  const [hovered, setHovered] = useState<string | null>(null)
  /** The region last touched on the map; it stays marked, with its value and what can be done with it below the map. */
  const [tapped, setTapped] = useState<string | null>(null)
  const [choosing, setChoosing] = useState(false)
  const chart = useRef<HTMLDivElement>(null)
  // The panel covers the lower half of the screen, so the chart moves into the upper half when it opens.
  const showChart = () => chart.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  useEffect(() => { if (choosing) showChart() }, [choosing])

  const place = keyOf(path)
  const level = useLoaded(place, () => loadLevel(path))
  const current = level.loadedKey === place ? level.value : undefined
  const endKey = `${place}@${range.to}`
  const end = useLoaded(endKey, () => loadFrame(path, range.to))
  const now = useLoaded(`${place}@${date}`, () => loadFrame(path, date))
  // While a new date loads, the last frame of the same place stays visible.
  const sameLevel = (key: string) => key.slice(0, key.lastIndexOf('@')) === place && key.includes('@')
  const endFrame = readyFrame(path, range.to) ?? (sameLevel(end.loadedKey) ? end.value : undefined)
  const frame = readyFrame(path, date) ?? (sameLevel(now.loadedKey) ? now.value : undefined)

  const regions = useMemo(() => {
    if (!current || !endFrame) return []
    const order = (name: string) => valueOf(current.byName.get(name), endFrame, { ...mode, per: sort.by === 'per-100k' ? 'per-100k' : 'total' }) ?? -1
    const listed = current.regions.filter((region) => endFrame.has(region.name))
    listed.sort((a, b) => (sort.by === 'name' ? a.name.localeCompare(b.name) : order(a.name) - order(b.name) || b.name.localeCompare(a.name)))
    return sort.ascending ? listed : listed.reverse()
  }, [current, endFrame, mode, sort])

  const preselected = useMemo(() => {
    if (!current || !endFrame) return []
    const size = (name: string) => valueOf(current.byName.get(name), endFrame, { metric: 'cases', time: 'to-date', per: 'total' }) ?? 0
    return current.regions.filter((region) => endFrame.has(region.name)).sort((a, b) => size(b.name) - size(a.name)).slice(0, covid.preselected).map((region) => region.name)
  }, [current, endFrame])
  const selection = selections[place] ?? preselected
  const selected = useMemo(() => new Set(selection.filter((name): name is string => name !== null)), [selection])
  const select = (next: (string | null)[]) => setSelections((all) => ({ ...all, [place]: next }))
  const toggle = (name: string) => {
    const slot = selection.indexOf(name)
    if (slot >= 0) return select(selection.map((item) => (item === name ? null : item)))
    const free = selection.indexOf(null)
    select(free >= 0 ? selection.map((item, i) => (i === free ? name : item)) : [...selection, name])
  }
  const go = (next: Path) => { setPath(next); setHovered(null); setTapped(null) }
  const pick = (name: string) => { if (current?.byName.get(name)?.children) go([...path, name]); else toggle(name) }

  const values = useMemo(() => new Map(regions.map((region) => [region.name, valueOf(region, frame, mode)] as [string, number | null])), [regions, frame, mode])
  const focus = coloured === 'selected' && selected.size > 0 ? selected : undefined

  const periodKey = view === 'map' && fit === 'period' ? `${place}|${range.from}|${range.to}` : null
  const period = useLoaded<Frame[]>(periodKey, () => Promise.all(sampleDates(range.from, range.to).map((day) => loadFrame(path, day))))
  const periodFrames = period.loadedKey === periodKey ? period.value : undefined
  const scale = useMemo(() => {
    const pool = regions.filter((region) => !focus || focus.has(region.name))
    if (fit === 'period' && periodFrames) return buildScale(periodFrames.flatMap((item) => pool.map((region) => valueOf(region, item, mode))))
    return buildScale(pool.map((region) => values.get(region.name) ?? null))
  }, [regions, values, focus, fit, periodFrames, mode])

  /* Lines */
  const names = selection.filter((name): name is string => name !== null)
  const seriesKey = view === 'lines' && current ? `${place}|${names.join('|')}` : null
  const series = useLoaded(seriesKey, async () => {
    const loaded = await Promise.all(names.map((name) => loadSeries(path, name)))
    const parent = path.length ? await loadWhole(path) : null
    return { place, byName: new Map<string, Series>(names.map((name, i) => [name, loaded[i]])), parent }
  })
  const seriesNow = series.value?.place === place ? series.value : undefined
  const dates = useMemo(() => {
    const all: string[] = []
    for (let day = range.from; day <= date; day = shiftDate(day, 1)) all.push(day)
    return all
  }, [range.from, date])
  const lines = useMemo((): Line[] => {
    if (!seriesNow || !current) return []
    const drawn = selection.flatMap((name, slot): Line[] => {
      const rows = name && seriesNow.byName.get(name)
      return name && rows ? [{ name, color: lineColor(slot), values: seriesValues(rows, current.byName.get(name)?.population ?? 0, mode, dates) }] : []
    })
    // As a rate, the whole is the average of its parts and shows who is above it.
    if (seriesNow.parent && mode.per === 'per-100k') drawn.push({ name: `${path[path.length - 1]} avg.`, color: '#d9d9d9', dashed: true, values: seriesValues(seriesNow.parent.series, seriesNow.parent.population, mode, dates) })
    return drawn
  }, [seriesNow, current, selection, mode, dates, path])

  const caption = (name: string) => { const region = current?.byName.get(name); return region?.caption ? `${name} ${region.caption}` : name }
  const error = level.error ?? end.error
  const noun = nounFor(path)
  const title = `${modeLabel(mode)}, ${formatDate(date)}`
  const spread = scale && scale.low > 0 ? scale.high / scale.low : 0
  const note = scale && fit === 'date' && spread < 1.6 && values.size > 1 ? `Close values: the highest is ${spread.toFixed(1)} times the lowest, so the tones stay close too.` : undefined

  return <><Choice kind="view" label="Chart" value={view} onChange={setView} options={[['map', 'Map'], ['lines', 'Lines']]} />
  <div className={`covid-board frame ${choosing ? 'is-choosing' : ''}`}>
    <div className="covid-controls">
      <Choice label="Count" value={mode.metric} onChange={(metric) => setMode({ ...mode, metric })} options={[['cases', 'Cases'], ['deaths', 'Deaths']]} />
      <Choice label="Time" value={mode.time} onChange={(time) => setMode({ ...mode, time })} options={[['to-date', 'To date'], ['on-day', 'On day']]} />
      <Choice label="Measure" value={mode.per} onChange={(per) => setMode({ ...mode, per })} options={[['per-100k', 'Per 100k'], ['total', 'Total']]} />
    </div>
    <PlacePath key={place} path={path} inside={regions.filter((region) => region.children).map((region) => region.name)} onGo={go} />
    <div className="covid-main">
      <div className="covid-stage" ref={chart}>
        <div className="covid-stage__head"><p>{title}</p>
          {view === 'map' && <div>
            <label>Color <select value={coloured} onChange={(event) => setColoured(event.target.value as typeof coloured)}><option value="all">all {noun}</option><option value="selected">selected only</option></select></label>
            <label>Scale fits <select value={fit} onChange={(event) => setFit(event.target.value as typeof fit)}><option value="date">this date</option><option value="period">whole period</option></select></label>
          </div>}
        </div>
        <div className="covid-stage__body" aria-busy={level.loading || now.loading || series.loading}>
          {error ? <Notice text={error} onRetry={() => { level.retry(); end.retry(); now.retry() }} />
            : !current || !endFrame ? <Notice text="Loading…" />
              : regions.length === 0 ? <Notice text={`The data for ${path[path.length - 1] ?? 'the world'} starts on ${formatDate(current.dates[0])}. Choose a later end date.`} />
              : view === 'lines'
                ? names.length === 0 ? <Notice text={`Select ${noun} in the list to compare them.`} />
                  : series.error ? <Notice text={series.error} onRetry={series.retry} />
                    : !seriesNow ? <Notice text="Loading…" />
                      : <TrendChart lines={lines} dates={dates} label={`${title}: ${names.join(', ')}`} hovered={hovered} onHover={setHovered} caption={caption} />
                : hasMap(path)
                  ? <RegionMap path={path} label={`${path[path.length - 1] ?? 'World'}. ${title}`} values={values} scale={scale} outlined={selected} focus={focus} hovered={hovered ?? tapped} onHover={setHovered} onPick={pick} onTap={setTapped}
                    hint={(name) => { const region = current.byName.get(name); return region?.caption || (region?.children ? 'Click to open' : selected.has(name) ? 'Click to deselect' : 'Click to select') }} />
                  : <Ranking values={[...values].filter(([name]) => !focus || focus.has(name))} scale={scale} hovered={hovered} onHover={setHovered} onPick={pick} />}
        </div>
        {view === 'map' && hasMap(path) && <div className="covid-tapped">{tapped && values.has(tapped)
          ? <><p><span>{caption(tapped)}</span><b>{formatValue(values.get(tapped) ?? null)}</b></p>
            <button type="button" aria-pressed={selected.has(tapped)} onClick={() => toggle(tapped)}>{selected.has(tapped) ? 'Selected' : 'Select'}</button>
            {!!current?.byName.get(tapped)?.children && <button type="button" onClick={() => go([...path, tapped])}>Open ›</button>}</>
          : <p>Tap a place to see its value.</p>}</div>}
        {view === 'map' && regions.length > 0 && <Legend scale={scale} noData={[...values.values()].includes(null)} note={!hasMap(path) ? `There is no matching map for ${path[path.length - 1]}, so its ${noun} are ranked instead.` : note} />}
      </div>
      {current && regions.length > 0 && <RegionPicker key={place} level={current} noun={noun} regions={regions} values={values} selection={selection} sort={sort.by} ascending={sort.ascending} onSort={(by, ascending) => setSort({ by, ascending })}
        onToggle={toggle} onSelect={select} onOpen={(name) => go([...path, name])} hovered={hovered ?? tapped} onHover={setHovered}
        open={choosing} onClose={() => setChoosing(false)} onShowChart={showChart} head={<Choice label="Chart" value={view} onChange={setView} options={[['map', 'Map'], ['lines', 'Lines']]} />} />}
    </div>
    <Timeline from={range.from} to={range.to} date={date} onDate={setDate} prepare={(day) => loadFrame(path, day)}
      onPlay={() => setFit('period')} onRange={(from, to) => { setRange({ from, to }); setDate((shown) => (shown < from ? from : shown > to || shown === range.to ? to : shown)) }} />
    <button type="button" className="covid-choose" onClick={() => setChoosing(true)} aria-expanded={choosing}>
      <span className="covid-choose__marks" aria-hidden="true">{selection.map((name, slot) => name && <i key={name} style={{ background: lineColor(slot) }} />)}</span>
      <span>{names.length} selected</span><b>Choose {noun}</b>
    </button>
    <p className="visually-hidden" aria-live="polite">{hovered && values.has(hovered) ? `${hovered}: ${formatValue(values.get(hovered) ?? null)}` : ''}</p>
  </div></>
}
