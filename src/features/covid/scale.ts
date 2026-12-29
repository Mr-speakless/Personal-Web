/**
 * Colour classes for the maps.
 *
 * Fixed classes cannot work here: the same number means something else for a country, a county and a zip code
 * (with the original fixed classes every US state had one colour). Classes are therefore fitted to what is shown,
 * with two rules that keep them honest:
 *   1. Breaks are quantiles rounded to readable numbers, so skewed data (totals, daily counts) still separates.
 *   2. The number of classes and the range of colours follow the real spread. When the highest value is only
 *      1.2 times the lowest, the map gets two or three neighbouring tones instead of a false black-to-white contrast.
 * Zero and "no data" are never part of the ramp.
 */
const RAMP = ['#1d4555', '#1f5f79', '#227c9e', '#3f9fc2', '#7cc3dc', '#cdebf5']
export const ZERO_COLOR = '#161616'
/** Each extra class needs the values to spread by another 25%. */
const SPREAD_PER_CLASS = 1.25

export type Scale = { breaks: number[]; colors: string[]; low: number; high: number; colorOf: (value: number | null) => string | null }

const quantile = (sorted: number[], p: number) => {
  const at = (sorted.length - 1) * p
  const low = Math.floor(at)
  return sorted[low] + (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low)
}

/** Rounds a break as coarsely as its distance to the neighbouring breaks allows. */
function roundBreak(value: number, gap: number) {
  if (!(gap > 0)) return Number(value.toPrecision(2))
  const step = 10 ** Math.floor(Math.log10(gap))
  const size = gap / step >= 5 ? step * 5 : gap / step >= 2 ? step * 2 : step
  return Number((Math.round(value / size) * size).toPrecision(6))
}

export function buildScale(values: (number | null)[]): Scale | null {
  const sorted = values.filter((value): value is number => value !== null && value > 0).sort((a, b) => a - b)
  if (!sorted.length) return null
  const low = sorted[0]
  const high = sorted[sorted.length - 1]
  const spread = sorted.length < 12 ? high / low : quantile(sorted, 0.95) / quantile(sorted, 0.05)
  const bySpread = Math.min(RAMP.length, spread < 1.05 ? 1 : 2 + Math.floor(Math.log(spread) / Math.log(SPREAD_PER_CLASS)))
  const count = Math.min(bySpread, new Set(sorted).size)
  const raw = Array.from({ length: count - 1 }, (_, i) => quantile(sorted, (i + 1) / count))
  const edges = [low, ...raw, high]
  const breaks = raw.map((value, i) => roundBreak(value, Math.min(value - edges[i], edges[i + 2] - value)))
    // Keep only breaks that really separate values.
    .filter((value, i, all) => value > low && value <= high && all.indexOf(value) === i)
    .filter((value, i, all) => sorted.some((item) => item < value && item >= (all[i - 1] ?? 0)))
  // The tones used are centred on the ramp and as wide as the spread; few regions with a wide spread get the ends.
  const first = Math.floor((RAMP.length - bySpread) / 2)
  const colors = Array.from({ length: breaks.length + 1 }, (_, i) => RAMP[first + (breaks.length ? Math.round((i * (bySpread - 1)) / breaks.length) : Math.floor((bySpread - 1) / 2))])
  return {
    breaks, colors, low, high,
    colorOf: (value) => (value === null ? null : value <= 0 ? ZERO_COLOR : colors[breaks.filter((edge) => value >= edge).length]),
  }
}
