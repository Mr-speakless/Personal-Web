/**
 * Data access for the COVID-19 dashboard. Same static JSON warehouse as the original dashboard:
 *   <root>/c_meta.json · <root>/c_days/<date>.json · <root>/c_series/<region>.json, children under c_subs/.
 * A place is addressed by its path, e.g. ['United States', 'New York', 'New York City', 'Queens'].
 */
import index from './maps.json'

const WAREHOUSE = 'https://raw.githubusercontent.com/EP-Visual-Design/COVID-19-parsed-data/main/c_data'
export const FIRST_DATE = '2020-01-22'
export const LAST_DATE = '2023-03-09'
/** Window of the "on day" average. Most places stopped reporting daily, so single days are mostly zeros and spikes. */
const AVERAGE_DAYS = 7
/** A first report above this is a source that starts mid-pandemic (New York City, May 2020), not one day of cases. */
const BACKLOG = 1000

export type Metric = 'cases' | 'deaths'
export type Mode = { metric: Metric; time: 'to-date' | 'on-day'; per: 'per-100k' | 'total' }
export type Path = readonly string[]
export type Region = { name: string; caption: string; population: number; children: number }
export type Level = { path: Path; dates: string[]; regions: Region[]; byName: Map<string, Region> }
type Counts = Record<Metric, number>
/** Cumulative counts and the average per day over the previous week, by region name. */
export type Frame = Map<string, { total: Counts; day: Counts }>
export type Series = { date: string; cases: number; deaths: number }[]

type RawMeta = { c_dates: string[]; c_regions: { c_ref: string; c_people?: number; n_subs?: number }[]; c_sub_captions?: Record<string, string> }
type RawDay = { c_ref: string; totals?: { Cases?: number; Deaths?: number } }[]
type RawSeries = { on?: string; Cases?: number; Deaths?: number }[]

const NYC = 'New York City'
const BOROUGH_COUNTIES = ['Bronx', 'Brooklyn', 'Manhattan', 'Queens', 'Staten Island']
/** Reporting buckets that are not places: ships, events, unallocated cases. */
const NOT_A_PLACE = /^(unknown|unassigned|out[ -]of|recovered|repatriated|port quarantine|us$|wuhan evacuee|ms zaandam|antarctica)|princess|olympics/i

export const keyOf = (path: Path) => path.join('/')
const isNewYorkState = (path: Path) => path.length === 2 && path[0] === 'United States' && path[1] === 'New York'
const folder = (name: string) => name.trim().replace(/ /g, '_').replace(/,/g, '')

function rootOf(path: Path) {
  // The city keeps its own warehouse, split by borough and zip code.
  const [base, rest] = path[2] === NYC && isNewYorkState(path.slice(0, 2)) ? ['nyc', path.slice(3)] : ['world', path]
  return [base, ...rest.map((name) => `c_subs/${folder(name)}`)].join('/')
}

/* ── Fetching: every file is requested once, shared by all figures on the page. ── */
const files = new Map<string, Promise<unknown>>()

async function request(url: string) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.ok) return await response.json() as unknown
      if (attempt === 3 || (response.status < 500 && response.status !== 429)) throw new Error(`The data source answered ${response.status}.`)
    } catch (error) {
      if (attempt === 3 || (error instanceof Error && error.message.startsWith('The data source'))) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, 400 * attempt))
  }
}

function once<T>(key: string, load: () => Promise<T>): Promise<T> {
  const known = files.get(key)
  if (known) return known as Promise<T>
  const pending = load()
  files.set(key, pending)
  // A failed request must not be remembered, so that "Try again" can work.
  pending.catch(() => files.delete(key))
  return pending
}
const getJson = <T,>(file: string) => once(file, () => request(`${WAREHOUSE}/${file}`) as Promise<T>)

export const loadLevel = (path: Path) => once(`level:${keyOf(path)}`, async (): Promise<Level> => {
  const meta = await getJson<RawMeta>(`${rootOf(path)}/c_meta.json`)
  let regions = meta.c_regions.filter((region) => !NOT_A_PLACE.test(region.c_ref)).map((region): Region => ({
    name: region.c_ref, caption: meta.c_sub_captions?.[region.c_ref] ?? '', population: region.c_people ?? 0, children: region.n_subs ?? 0,
  }))
  if (isNewYorkState(path)) {
    // The county file lists the five boroughs; the city they form is where borough and zip code data begin.
    const boroughs = regions.filter((region) => BOROUGH_COUNTIES.includes(region.name))
    regions = regions.filter((region) => region.name !== NYC && !BOROUGH_COUNTIES.includes(region.name))
    regions.push({ name: NYC, caption: '', population: boroughs.reduce((sum, region) => sum + region.population, 0), children: boroughs.length })
  }
  const dates = meta.c_dates.filter((date) => date >= FIRST_DATE && date <= LAST_DATE)
  return { path, dates, regions, byName: new Map(regions.map((region) => [region.name, region])) }
})

const latest = (dates: string[], date: string) => {
  let low = 0
  let high = dates.length
  while (low < high) { const middle = (low + high) >> 1; if (dates[middle] <= date) low = middle + 1; else high = middle }
  return dates[low - 1]
}
export const shiftDate = (date: string, days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
const daysBetween = (from: string, to: string) => (Date.parse(to) - Date.parse(from)) / 86400000

async function loadTotals(path: Path, date: string | undefined): Promise<Map<string, Counts>> {
  if (!date) return new Map()
  const rows = await getJson<RawDay>(`${rootOf(path)}/c_days/${date}.json`)
  const totals = new Map(rows.map((row) => [row.c_ref, { cases: row.totals?.Cases ?? 0, deaths: row.totals?.Deaths ?? 0 }]))
  if (isNewYorkState(path)) {
    const city = { cases: 0, deaths: 0 }
    for (const name of BOROUGH_COUNTIES) { city.cases += totals.get(name)?.cases ?? 0; city.deaths += totals.get(name)?.deaths ?? 0 }
    totals.set(NYC, city)
  }
  return totals
}

const ready = new Map<string, Frame>()
const frameKey = (path: Path, date: string) => `${keyOf(path)}@${date}`
/** The frame if it has already been loaded, so playback and level changes can render without a gap. */
export const readyFrame = (path: Path, date: string) => ready.get(frameKey(path, date))

export const loadFrame = (path: Path, date: string) => once(`frame:${frameKey(path, date)}`, async (): Promise<Frame> => {
  const level = await loadLevel(path)
  const now = latest(level.dates, date)
  const before = now ? latest(level.dates, shiftDate(now, -AVERAGE_DAYS)) : undefined
  const [totals, earlier] = await Promise.all([loadTotals(path, now), loadTotals(path, before)])
  const days = now && before ? daysBetween(before, now) : AVERAGE_DAYS
  const frame: Frame = new Map()
  for (const { name } of level.regions) {
    const total = totals.get(name)
    if (!total) continue
    const past = earlier.get(name)
    // Corrections can lower a cumulative count; a negative day is shown as zero.
    const perDay = (metric: Metric) => Math.max(0, total[metric] - (past?.[metric] ?? 0)) / days
    // Without an earlier report the whole backlog would look like one week of cases.
    const backlog = !before || (!past && total.cases > BACKLOG)
    frame.set(name, { total, day: backlog ? { cases: 0, deaths: 0 } : { cases: perDay('cases'), deaths: perDay('deaths') } })
  }
  ready.set(frameKey(path, date), frame)
  return frame
})

export const loadSeries = (path: Path, name: string) => once(`series:${keyOf([...path, name])}`, async (): Promise<Series> => {
  const read = async (region: string) => (await getJson<RawSeries>(`${rootOf(path)}/c_series/${folder(region)}.json`))
    .filter((row) => row.on).map((row) => ({ date: row.on!, cases: row.Cases ?? 0, deaths: row.Deaths ?? 0 }))
  if (name !== NYC || !isNewYorkState(path)) return read(name)
  const byDate = new Map<string, Series[number]>()
  for (const rows of await Promise.all(BOROUGH_COUNTIES.map(read))) for (const row of rows) {
    const sum = byDate.get(row.date) ?? { date: row.date, cases: 0, deaths: 0 }
    byDate.set(row.date, { date: row.date, cases: sum.cases + row.cases, deaths: sum.deaths + row.deaths })
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1))
})

/** The series of the open place itself, for the average line. New York City comes from the same source as its boroughs. */
export async function loadWhole(path: Path) {
  const above = path.slice(0, -1)
  const name = path[path.length - 1]
  const level = await loadLevel(name === NYC ? path : above)
  if (name !== NYC) return { series: await loadSeries(above, name), population: level.byName.get(name)?.population ?? 0 }
  const rows = await getJson<RawSeries>(`${rootOf(path)}/c_series/_totals.json`)
  return {
    series: rows.filter((row) => row.on).map((row) => ({ date: row.on!, cases: row.Cases ?? 0, deaths: row.Deaths ?? 0 })),
    population: level.regions.reduce((sum, region) => sum + region.population, 0),
  }
}

/* ── Values ── */
/** The displayed number for one region, or null when the source has nothing to compute it from. */
export function valueOf(region: Region | undefined, frame: Frame | undefined, mode: Mode): number | null {
  const row = region && frame?.get(region.name)
  if (!region || !row) return null
  const count = (mode.time === 'on-day' ? row.day : row.total)[mode.metric]
  if (mode.per === 'total') return count
  return region.population > 0 ? (count / region.population) * 100000 : null
}

/** One value per date; days without a report repeat the last cumulative count. */
export function seriesValues(series: Series, population: number, mode: Mode, dates: string[]): (number | null)[] {
  if (!dates.length || (mode.per === 'per-100k' && !population)) return dates.map(() => null)
  const metric = mode.metric
  let cursor = 0
  let last = 0
  let first = true
  const cumulative: number[] = []
  const start = Date.parse(dates[0]) - AVERAGE_DAYS * 86400000
  const end = Date.parse(dates[dates.length - 1])
  for (let time = start; time <= end; time += 86400000) {
    const date = new Date(time).toISOString().slice(0, 10)
    while (cursor < series.length && series[cursor].date <= date) {
      last = series[cursor][metric]
      if (first && last > BACKLOG && time > start) for (let i = 0; i < cumulative.length; i += 1) cumulative[i] = last
      first = false
      cursor += 1
    }
    cumulative.push(last)
  }
  const scale = mode.per === 'per-100k' ? 100000 / population : 1
  const startsLate = series.length > 0 && series[0][metric] > BACKLOG
  return dates.map((date) => {
    if (!series.length || date < series[0].date) return startsLate ? null : 0
    const i = daysBetween(dates[0], date) + AVERAGE_DAYS
    return (mode.time === 'on-day' ? Math.max(0, cumulative[i] - cumulative[i - AVERAGE_DAYS]) / AVERAGE_DAYS : cumulative[i]) * scale
  })
}

/* ── Maps and flags ── */
export type MapFile = { size: [number, number]; shapes: { region?: string; d: string }[] }
const mapKeys = new Set(index.maps)
const flags = index.flags as Record<string, string>
const mapKey = (path: Path) => (path.length
  ? path.map((name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).join('--')
  : 'world')
export const hasMap = (path: Path) => mapKeys.has(mapKey(path))
export const loadMap = (path: Path) => once(`map:${mapKey(path)}`, () => request(`/assets/covid/maps/${mapKey(path)}.json`) as Promise<MapFile>)
export const flagOf = (name: string) => (flags[name] ? `/assets/covid/flags/${flags[name]}.svg` : null)

/* ── Words and numbers ── */
export function formatValue(value: number | null) {
  if (value === null) return 'No data'
  if (value === 0) return '0'
  // Small rates keep two digits that matter (0.0042), so neighbouring legend classes never read the same.
  return value.toLocaleString('en-US', value < 1 ? { maximumSignificantDigits: 2 } : { maximumFractionDigits: value < 100 ? 1 : 0 })
}
export const formatDate = (date: string) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' })
export function modeLabel(mode: Mode) {
  const metric = mode.metric === 'cases' ? 'Cases' : 'Deaths'
  const per = mode.per === 'per-100k' ? ' per 100k people' : ''
  return mode.time === 'on-day' ? `${metric}${per} on day, 7-day average` : `${metric}${per} to date`
}
