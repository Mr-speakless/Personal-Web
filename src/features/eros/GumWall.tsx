import { useState } from 'react'
import { gumLines } from './gumLines'

const VIEWS = [['print', '2D Print'], ['line', '1D Line']] as const

/**
 * Eleven gum prints and the airbag they became, inside a clear bag. To 1D: the lines draw themselves, then the prints fade.
 * Back to 2D plays the same in reverse: the lines pull back, then the prints return.
 */
export function GumWall() {
  const [view, setView] = useState<(typeof VIEWS)[number][0]>('print')
  return <div className={`eros-wall is-${view}`}>
    <div className="eros-switch cells" role="group" aria-label="Show">
      {VIEWS.map(([key, name]) => <button type="button" className="frame" aria-pressed={view === key} onClick={() => setView(key)} key={key}>{name}</button>)}
    </div>
    <div className="eros-wall__bag">
      <ul>
        {gumLines.map((lines, i) => <li key={i} style={{ ['--i' as string]: i }}>
          <img src={`/assets/eros/gum/print-${String(i + 1).padStart(2, '0')}.webp`} alt={`Print of chewed gum ${i + 1}`} data-no-zoom loading="lazy" />
          <GumLine lines={lines} />
        </li>)}
        <li className="is-bound"><img src="/assets/eros/gum/bound.webp" alt="Airbag bound by black ropes" data-no-zoom loading="lazy" /></li>
      </ul>
      <img className="eros-wall__film" src="/assets/eros/gum/bag.webp" alt="" loading="lazy" />
    </div>
  </div>
}

export function GumLine({ lines }: { lines: string[] }) {
  return <svg className="eros-line" viewBox="0 0 270 190" aria-hidden="true">{lines.map((d) => <path d={d} pathLength={1} key={d} />)}</svg>
}
