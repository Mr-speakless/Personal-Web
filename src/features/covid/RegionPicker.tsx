import { useState, type ReactNode } from 'react'
import { flagOf, formatValue, type Level, type Region } from './data'
import { useSheet } from './hooks'
import { lineColor } from './TrendChart'

export type Sort = 'total' | 'per-100k' | 'name'
type Props = {
  level: Level
  noun: string
  /** Regions in list order. */
  regions: Region[]
  values: Map<string, number | null>
  /** Selected names by colour slot; a removed region leaves its slot empty. */
  selection: (string | null)[]
  sort: Sort
  ascending: boolean
  onSort: (sort: Sort, ascending: boolean) => void
  onToggle: (name: string) => void
  onSelect: (names: string[]) => void
  onOpen: (name: string) => void
  hovered: string | null
  onHover: (name: string | null) => void
  /** On small screens the list is a panel over the lower half of the screen, with `head` as its top row. */
  open: boolean
  onClose: () => void
  onShowChart: () => void
  head: ReactNode
}

/** Lists one level at a time. The box selects, the arrow opens the level below; both selections are remembered. */
export function RegionPicker({ level, noun, regions, values, selection, sort, ascending, onSort, onToggle, onSelect, onOpen, hovered, onHover, open, onClose, onShowChart, head }: Props) {
  const [query, setQuery] = useState('')
  const sheet = useSheet<HTMLElement>(open, onClose, onShowChart)
  const text = query.trim().toLowerCase()
  const shown = text ? regions.filter((region) => `${region.name} ${region.caption}`.toLowerCase().includes(text)) : regions
  const count = selection.filter(Boolean).length
  return <aside ref={sheet} className={`covid-picker ${open ? 'is-open' : ''}`} aria-label={`Choose ${noun}`}>
    <div className="covid-picker__head">{head}<span>{count} selected</span><button type="button" onClick={onClose}>Done</button></div>
    <input type="search" autoComplete="off" autoCorrect="off" spellCheck={false} className="covid-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={`Search ${regions.length} ${noun}`} aria-label={`Search ${noun}`} />
    <div className="covid-picker__bars">
    <div className="covid-picker__bar">
      <label>Sort <select value={sort} onChange={(event) => onSort(event.target.value as Sort, event.target.value === 'name')}><option value="total">by total</option><option value="per-100k">by per 100k</option><option value="name">by name</option></select></label>
      <button type="button" onClick={() => onSort(sort, !ascending)} aria-label={ascending ? 'Ascending, switch to descending' : 'Descending, switch to ascending'}>{ascending ? '↑' : '↓'}</button>
    </div>
    <div className="covid-picker__bar">
      <span>{count} selected</span>
      <span><button type="button" onClick={() => onSelect(shown.slice(0, 8).map((region) => region.name))}>First 8</button><button type="button" disabled={!count} onClick={() => onSelect([])}>Clear</button></span>
    </div>
    </div>
    <ul>
      {shown.map((region) => {
        const slot = selection.indexOf(region.name)
        const flag = level.path.length === 0 ? flagOf(region.name) : null
        return <li key={region.name} className={hovered === region.name ? 'is-hovered' : undefined} onPointerEnter={() => onHover(region.name)} onPointerLeave={() => onHover(null)}>
          <label>
            <input type="checkbox" checked={slot >= 0} onChange={() => onToggle(region.name)} style={slot >= 0 ? { background: lineColor(slot), borderColor: lineColor(slot) } : undefined} />
            {level.path.length === 0 && <span className="covid-flag">{flag && <img src={flag} alt="" loading="lazy" />}</span>}
            <span className="covid-picker__name">{region.name}{region.caption && <small> {region.caption}</small>}</span>
            <span>{formatValue(values.get(region.name) ?? null)}</span>
          </label>
          {region.children > 0 ? <button type="button" onClick={() => onOpen(region.name)} aria-label={`Open ${region.name}`} title={`Open ${region.name}`}>›</button> : <i />}
        </li>
      })}
      {shown.length === 0 && <li className="covid-picker__none">Nothing matches “{query}”.</li>}
    </ul>
  </aside>
}
