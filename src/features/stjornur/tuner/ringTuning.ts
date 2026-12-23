import { world } from '../../../config/stjornur'

export type Ring = typeof world.ring
export type Zone = Ring['look']['zones'][number]
type Json = Record<string, unknown>

const KEY = 'stjornur-ring'
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)

/** The values in the config file, untouched by the sliders. */
export const defaults: Ring = structuredClone(world.ring)

const isZone = (z: unknown): z is Zone => isObject(z) && Object.keys(defaults.look.zones[0]).every((k) => Number.isFinite(z[k]))

/** Copies known values of the right kind only, so a pasted text cannot break the world. Returns how many fitted. */
function merge(target: Json, source: Json): number {
  let count = 0
  for (const [key, value] of Object.entries(source)) {
    const own = target[key]
    if (key === 'zones') { if (Array.isArray(value) && value.length && value.every(isZone)) { target[key] = value.map((z) => ({ ...z })); count++ } }
    else if (isObject(own)) { if (isObject(value)) count += merge(own, value) }
    else if (typeof own === 'number' ? Number.isFinite(value) : typeof own === 'string' && typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) { target[key] = value; count++ }
  }
  return count
}

export const load = (values: unknown) => isObject(values) ? merge(world.ring, structuredClone(values)) : 0
export const read = (from: unknown, path: string): unknown => path.split('.').reduce<unknown>((o, k) => isObject(o) ? o[k] : undefined, from)
export function write(path: string, value: number | string) {
  const keys = path.split('.'), last = keys.pop()!
  const parent = keys.reduce<unknown>((o, k) => (o as Json)[k], world.ring)
  ;(parent as Json)[last] = value
}

export const writeZone = (i: number, key: keyof Zone, value: number) => { world.ring.look.zones[i][key] = value }

export const save = () => localStorage.setItem(KEY, JSON.stringify(world.ring))
export const forget = () => localStorage.removeItem(KEY)
// Brings back the last session. This module has to be imported before the world is built.
try { load(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { forget() }

/** Readable text: one zone per line. */
export function toText() {
  const zones = world.ring.look.zones.map((z) => `      ${JSON.stringify(z)}`).join(',\n')
  return JSON.stringify({ ...world.ring, look: { ...world.ring.look, zones: '@' } }, null, 2).replace('"@"', `[\n${zones}\n    ]`)
}
