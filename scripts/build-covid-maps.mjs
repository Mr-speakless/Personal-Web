/**
 * Turns the map SVGs of the COVID-19 dashboard repo into the small JSON maps used by /work/covid19.
 *
 *   node scripts/build-covid-maps.mjs ../ITP-dataVisualize-dashboard
 *
 * The dashboard inlines ~6 MB of SVG and matches region names to paths in the browser. Here both happen once:
 * every outline is scaled to 1000 units, simplified and written with the region name used by the data
 * (the matching rules and alias tables are read from the dashboard source, so they live in one place).
 * Output: public/assets/covid/maps/<key>.json, public/assets/covid/flags/<code>.svg, src/features/covid/maps.json.
 */
import { copyFile, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'

const source = path.resolve(process.argv[2] ?? '../ITP-dataVisualize-dashboard')
const assets = path.join(source, 'src/assets')
const dashboard = path.join(source, 'src/conponents/formal_dashboard')
const out = 'public/assets/covid'
const data = 'https://raw.githubusercontent.com/EP-Visual-Design/COVID-19-parsed-data/main/c_data'
const SIZE = 1000
const TOLERANCE = 0.35

const mapSource = await readFile(path.join(dashboard, 'chartConponents/WorldProjectionMap.jsx'), 'utf8')
const flagSource = await readFile(path.join(dashboard, 'countryFlags.js'), 'utf8')

/** Reads a top-level constant literal out of the dashboard source. */
function constant(text, name) {
  const start = text.indexOf(`const ${name} = `)
  if (start < 0) throw new Error(`${name} not found in the dashboard source`)
  const body = text.slice(start + `const ${name} = `.length)
  const end = body.search(/\n(?:\}\)|\}|\]\))\r?\n/)
  return new Function(`return ${body.slice(0, body.indexOf('\n', end + 1))}`)()
}
const worldAliases = constant(mapSource, 'mapNameAliases')
const aliasesByCountry = constant(mapSource, 'regionalMapNameAliasesByCountry')
const dropWords = constant(mapSource, 'regionalMapCanonicalDropWords')
const stateCodes = constant(mapSource, 'usaStateCodeByRegionName')
const codeOverrides = constant(flagSource, 'countryCodeOverrides')

/** Outlines whose file name is misspelt or suffixed, so the dashboard's own rules leave them blank: data name → outline name. */
const corrections = {
  Chile: { Metropolitana: 'Región Metropolitana de Santiago', Aysen: 'Aisén del General Carlos Ibáñez del Campo', Magallanes: 'Magallanes y Antártica Chilena' },
  Colombia: { 'Capital District': 'Distrito Capital de Bogotá' },
  Sweden: { 'Jamtland Harjedalen': 'Jämtland', Sormland: 'Södermanland', Varmland: 'Värmland' },
  Germany: { Bayern: 'Bayern' },
  Ukraine: { 'Kiev Oblast': 'Kyivska', Kiev: 'Kyivska' },
  'United States': {
    'San Francisco': 'San Franciso', Lake: 'Lake FL', Desoto: 'De Soto', McDonough: 'Donough', Mitchell: 'Mitchcell', Baltimore: 'Baltimore County',
    'Grand Traverse': 'Grand Treverse', Worth: 'Worth, NO', Gasconade: 'Gasconage', 'Ste. Genevieve': 'Sainte Genevieve', Lyon: 'Lyon NV',
    McKinley: 'McKinely', Guadalupe: 'Guadelupe', Kingsbury: 'Kingsburg', Grant: 'Grand', 'Oglala Lakota': 'Shannon',
    Summit: 'Summit UT', Chittenden: 'Chittenden,VT', Albemarle: 'Albermarle', 'Fairbanks North Star': 'Fairbanks North Stark', 'Southeast Fairbanks': 'SE Fairbanks', Kusilvak: 'Wade Hampton',
  },
}

const lookup = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\u0020-\u007E]/g, ' ')
  .replace(/\*/g, '').replace(/&/g, ' and ').replace(/[().,'_-]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase()
const compact = (value) => lookup(value).replace(/ /g, '')
const canonical = (value) => lookup(value).replace(/\bcity of\b/g, ' ').split(' ').filter((word) => word && !dropWords.has(word)).join(' ')

function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    row = next
  }
  return row[b.length]
}

/* ── SVG → polygons. Every source map uses straight segments only (M L H V Z). ── */
function readPaths(svg) {
  return [...svg.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<path\b([^>]*)>/g)].map(([, tag]) => {
    const attribute = (name) => tag.match(new RegExp(`(?:^|\\s)${name}="([^"]*)"`))?.[1]
    return {
      names: ['name', 'title', 'id', 'class'].map(attribute).filter(Boolean),
      state: attribute('data-id'),
      rings: readRings(attribute('d') ?? ''),
    }
  }).filter((shape) => shape.rings.length > 0)
}

function readRings(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? []
  const rings = []
  let ring = null
  let command = ''
  let x = 0
  let y = 0
  let start = [0, 0]
  for (let i = 0; i < tokens.length;) {
    if (/^[a-zA-Z]$/.test(tokens[i])) {
      command = tokens[i]
      i += 1
      if (command === 'z' || command === 'Z') { [x, y] = start; ring = null }
      continue
    }
    const relative = command === command.toLowerCase()
    const kind = command.toUpperCase()
    if (kind === 'H') { x = (relative ? x : 0) + Number(tokens[i]); i += 1 }
    else if (kind === 'V') { y = (relative ? y : 0) + Number(tokens[i]); i += 1 }
    else if (kind === 'M' || kind === 'L') {
      x = (relative ? x : 0) + Number(tokens[i])
      y = (relative ? y : 0) + Number(tokens[i + 1])
      i += 2
    } else throw new Error(`Unsupported path command ${command}`)
    if (kind === 'M') {
      ring = [[x, y]]
      rings.push(ring)
      start = [x, y]
      command = relative ? 'l' : 'L'
    } else {
      if (!ring) { ring = [start]; rings.push(ring) }
      ring.push([x, y])
    }
  }
  return rings
}

function simplify(points) {
  if (points.length < 4) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  // Closed rings start and end on the same point, so split them at the farthest vertex first.
  const far = points.reduce((best, p, i) => (Math.hypot(p[0] - points[0][0], p[1] - points[0][1]) > Math.hypot(points[best][0] - points[0][0], points[best][1] - points[0][1]) ? i : best), 0)
  keep[far] = 1
  const stack = [[0, far], [far, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = points[a]
    const dx = points[b][0] - ax
    const dy = points[b][1] - ay
    const length = Math.hypot(dx, dy) || 1
    let worst = TOLERANCE
    let index = 0
    for (let i = a + 1; i < b; i += 1) {
      const off = Math.abs(dy * (points[i][0] - ax) - dx * (points[i][1] - ay)) / length
      if (off > worst) { worst = off; index = i }
    }
    if (index) { keep[index] = 1; stack.push([a, index], [index, b]) }
  }
  return points.filter((_, i) => keep[i])
}

function bounds(shapes) {
  const box = [Infinity, Infinity, -Infinity, -Infinity]
  for (const { rings } of shapes) for (const ring of rings) for (const [x, y] of ring) {
    box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y)
  }
  return box
}

/** Fits the map to a 1000-unit box around `focus` and writes compact relative paths. */
function writeShapes(shapes, focus = shapes) {
  const [x0, y0, x1, y1] = bounds(focus)
  const scale = SIZE / Math.max(x1 - x0, y1 - y0)
  const pad = 12
  const width = Math.round((x1 - x0) * scale + pad * 2)
  const height = Math.round((y1 - y0) * scale + pad * 2)
  const byRegion = new Map()
  for (const shape of shapes) {
    let d = ''
    for (const ring of shape.rings) {
      const points = simplify(ring.map(([x, y]) => [(x - x0) * scale + pad, (y - y0) * scale + pad]))
      if (!points.some(([x, y]) => x > 0 && y > 0 && x < width && y < height)) continue
      let px = 0
      let py = 0
      let part = ''
      let count = 0
      for (const [x, y] of points) {
        const nx = Math.round(x * 10)
        const ny = Math.round(y * 10)
        if (count && nx === px && ny === py) continue
        const step = [nx - (count ? px : 0), ny - (count ? py : 0)].map((n) => String(n / 10).replace(/^(-?)0\./, '$1.'))
        part += (count === 0 ? 'M' : count === 1 ? 'l' : ' ') + step.join(' ')
        px = nx; py = ny; count += 1
      }
      if (count > 2) d += `${part.replace(/ -/g, '-')}z`
    }
    if (d) byRegion.set(shape.region ?? '', (byRegion.get(shape.region ?? '') ?? '') + d)
  }
  return { size: [width, height], shapes: [...byRegion].map(([region, d]) => (region ? { region, d } : { d })) }
}

/** Same order of rules as the dashboard: exact, alias, compact, canonical, then a unique near match. */
function bindRegions(shapes, regions, country) {
  const aliases = Object.fromEntries(Object.entries(aliasesByCountry[country] ?? {}).map(([a, b]) => [lookup(a), lookup(b)]))
  const entries = shapes.flatMap((shape) => shape.names.map((name) => ({ shape, key: lookup(name), compact: compact(name), canonical: canonical(name) })))
  const single = (list) => (new Set(list.map((entry) => entry.shape)).size === 1 ? list[0] : undefined)
  const missing = []
  const fixes = corrections[country] ?? {}
  // Ukraine draws the region and the city of Kyiv under one name; the region is the larger outline.
  const area = (shape) => { const [x0, y0, x1, y1] = bounds([shape]); return (x1 - x0) * (y1 - y0) }
  for (const region of Object.keys(fixes).concat(regions.filter((name) => !fixes[name]))) {
    const key = lookup(region)
    if (!regions.includes(region)) continue
    const corrected = lookup(fixes[region])
    let match = (corrected ? entries.filter((entry) => entry.key === corrected && !entry.shape.region).sort((a, b) => area(b.shape) - area(a.shape))[0] : undefined)
      ?? entries.find((entry) => entry.key === key)
      ?? entries.find((entry) => aliases[key] && entry.key === aliases[key])
      ?? single(entries.filter((entry) => entry.compact === compact(region)))
      ?? (canonical(region) ? single(entries.filter((entry) => entry.canonical === canonical(region))) : undefined)
    if (!match && country !== 'United States' && compact(region).length >= 4) {
      const ranked = entries.map((entry) => ({ entry, off: distance(compact(region), entry.compact) })).sort((a, b) => a.off - b.off)
      const best = ranked.filter((item) => item.off === ranked[0]?.off).map((item) => item.entry)
      if (ranked[0]?.off <= 2 && ranked[0].off / Math.max(compact(region).length, ranked[0].entry.compact.length) <= 0.34) match = single(best)
    }
    if (match && !match.shape.region) match.shape.region = region
    else missing.push(region)
  }
  const spare = shapes.filter((shape) => !shape.region).map((shape) => shape.names[0])
  if (process.env.VERBOSE && missing.length && spare.length) console.log(`  unused outlines: ${spare.join(' | ')}`)
  return missing
}

const slug = (hierarchy) => (hierarchy.length ? hierarchy.map((name) => lookup(name).replace(/ /g, '-')).join('--') : 'world')
const folder = (name) => name.trim().replace(/ /g, '_').replace(/,/g, '')
const getMeta = async (root) => {
  const response = await fetch(`${data}/${root}/c_meta.json`)
  if (!response.ok) throw new Error(`${root}: ${response.status}`)
  return response.json()
}
const worldRoot = (hierarchy) => ['world', ...hierarchy.map((name) => `c_subs/${folder(name)}`)].join('/')
const read = (file) => readFile(path.join(assets, file), 'utf8')

const keys = []
let bytes = 0
async function save(hierarchy, map, missing) {
  const key = slug(hierarchy)
  const text = JSON.stringify(map)
  const named = map.shapes.filter((shape) => shape.region).length
  bytes += text.length
  keys.push(key)
  await writeFile(`${out}/maps/${key}.json`, text)
  console.log(`${key.padEnd(44)} ${String(Math.round(text.length / 1024)).padStart(4)} KB  ${named} regions${missing.length ? `, no outline: ${missing.join(', ')}` : ''}`)
}

await rm(`${out}/maps`, { recursive: true, force: true })
await rm(`${out}/flags`, { recursive: true, force: true })
await mkdir(`${out}/maps`, { recursive: true })
await mkdir(`${out}/flags`, { recursive: true })

/* ── World ── */
const world = await getMeta('world')
const display = new Intl.DisplayNames(['en'], { type: 'region' })
const codeByName = {}
for (let a = 65; a <= 90; a += 1) for (let b = 65; b <= 90; b += 1) {
  const code = String.fromCharCode(a, b)
  const name = display.of(code)
  // Retired codes (DD, SU, YU …) share the current name, so keep every code a name can have.
  if (name && name !== code) (codeByName[lookup(name)] ??= []).push(code)
}
const codesOf = (name) => (name === 'occupied Palestinian territory' ? ['PS'] : codeOverrides[name] ? [codeOverrides[name]] : codeByName[lookup(name)] ?? (worldAliases[lookup(name)] ? [worldAliases[lookup(name)]] : []))
const included = JSON.parse(await read('mapIncludedCountry.json'))
const mapCode = Object.fromEntries(Object.entries(included).map(([code, name]) => [lookup(name), code]))
// Some countries appear under old names too; prefer the row that is still reported on the last day.
const lastDay = await (await fetch(`${data}/world/c_days/${world.c_dates.at(-1)}.json`)).json()
const reported = lastDay.map((row) => row.c_ref)
const countryByCode = {}
for (const name of reported) for (const code of codesOf(name)) countryByCode[code] ??= name
const worldShapes = readPaths(await read('world.svg'))
for (const shape of worldShapes) {
  const codes = shape.names.flatMap((name) => [/^[A-Z]{2}$/.test(name) ? name : null, mapCode[lookup(name)], ...codesOf(name), lookup(name) === 'russian federation' ? 'RU' : null])
  shape.region = codes.map((code) => countryByCode[code]).find(Boolean)
}
const drawn = new Set(worldShapes.map((shape) => shape.region))
await save([], writeShapes(worldShapes), reported.filter((name) => !drawn.has(name)))
const codes = {}
for (const name of reported) {
  const code = codesOf(name).find((candidate) => existsSync(path.join(source, `public/flags/${candidate}.svg`)))
  if (!code) continue
  codes[name] = code
  await copyFile(path.join(source, `public/flags/${code}.svg`), `${out}/flags/${code}.svg`)
}

/* ── Countries. France reports its mainland as one row, Denmark and New Zealand only overseas territories, so they have no map. ── */
const files = { Australia: 'AustraliaMap', Belgium: 'BelgiumProvincesMap', Brazil: 'BrazilMap', Canada: 'CanadaProvincesMap', Chile: 'Chile', China: 'ChinaMap', Colombia: 'ColombiaMap', Germany: 'GermanyMap', India: 'IndiaMap', Italy: 'ItalyMap', Japan: 'JapaneseMap', Malaysia: 'MalaysiaMap', Mexico: 'MexicoMap', Netherlands: 'NetherlandsMap', Pakistan: 'PakistanMap', Peru: 'PeruMap', Russia: 'RussiaMap', Spain: 'SpainMap', Sweden: 'SwedenMap', Ukraine: 'UkraineMap', 'United Kingdom': 'UnitedKingdomNationsMap' }
for (const [country, file] of Object.entries(files)) {
  const meta = await getMeta(worldRoot([country]))
  const shapes = readPaths(await read(`${file}.svg`))
  const missing = bindRegions(shapes, meta.c_regions.map((region) => region.c_ref), country)
  await save([country], writeShapes(shapes), missing)
}

/* ── United States: states, then counties ── */
const US = 'United States'
const usMeta = await getMeta(worldRoot([US]))
const stateNames = usMeta.c_regions.map((region) => region.c_ref)
const usShapes = readPaths(await read('UnitedStatesMap.svg'))
for (const name of stateNames) {
  const code = stateCodes[lookup(name)]?.toUpperCase()
  usShapes.filter((shape) => code && shape.state === code).forEach((shape) => { shape.region = name })
}
await save([US], writeShapes(usShapes), stateNames.filter((name) => !usShapes.some((shape) => shape.region === name)))
const countyFiles = await readdir(path.join(assets, 'USAmap'))
for (const state of stateNames) {
  const code = stateCodes[lookup(state)]
  if (!code || code === 'dc') continue
  const file = countyFiles.find((name) => name === `usa-${code}.svg`) ?? countyFiles.find((name) => name.startsWith(`usa-${code} (`))
  if (!file) { console.log(`${state}: no county map`); continue }
  const meta = await getMeta(worldRoot([US, state]))
  // The New Jersey file also draws Staten Island, which belongs to New York.
  const shapes = readPaths(await read(`USAmap/${file}`)).filter((shape) => !shape.names.includes('Richmond, NY'))
  const missing = bindRegions(shapes, meta.c_regions.map((region) => region.c_ref), US)
  if (state === 'New York') for (const shape of shapes) {
    // The dashboard shows the borough counties as one city, so their outlines form one region.
    if (['Bronx', 'Brooklyn', 'Manhattan', 'Queens'].includes(shape.region)) shape.region = 'New York City'
  }
  await save([US, state], writeShapes(shapes), missing)
}

/* ── New York City: boroughs, then zip codes (one file per borough, the rest of the city as context) ── */
const NYC = [US, 'New York', 'New York City']
const boroughs = readPaths(await read('NycBoroughsMap.svg')).map((shape) => ({ ...shape, region: shape.names[0] }))
await save(NYC, writeShapes(boroughs), [])
const zips = readPaths(await read('NycZipcodesMap.svg'))
for (const { region: borough } of boroughs) {
  const meta = await getMeta(`nyc/c_subs/${folder(borough)}`)
  const names = meta.c_regions.map((region) => region.c_ref)
  const shapes = zips.map((shape) => ({ ...shape, region: names.find((name) => shape.names.includes(name)) }))
  await save([...NYC, borough], writeShapes(shapes, shapes.filter((shape) => shape.region)), names.filter((name) => !shapes.some((shape) => shape.region === name)))
}

await writeFile('src/features/covid/maps.json', `${JSON.stringify({ maps: keys, flags: codes }, null, 1)}\n`)
console.log(`${keys.length} maps, ${Math.round(bytes / 1024)} KB in total; ${Object.keys(codes).length} flags`)
