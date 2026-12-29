import { useEffect, useRef, useState, type ReactNode } from 'react'
import { swipe } from '../../hooks/swipe'
import { PORTRAIT, useMediaQuery } from '../../hooks/useMediaQuery'
import { ART } from './trilogyArt'
import './Trilogy.css'

const dir = '/assets/eros/trilogy'

/** Milliseconds each stage stays lit while the cycle runs by itself. */
const STAGE_MS = 6500

/** Centre of the triangle in the coordinates of the design file. */
const C = [1120, 631]

const STAGES = [
  {
    id: 'birth', name: 'The Birth',
    text: ['Chewing gum has just been born, bringing with it sweet flavors and passionate chewing.', 'Repressed Eros has just been born, bringing oppression, but not fatality.'],
  },
  {
    id: 'confront', name: 'The Confront',
    text: ['The bubble of chewing gum is forced to the verge of bursting.', 'The repression of Eros intensifies and the confrontation escalates.'],
  },
  {
    id: 'expire', name: 'Expire',
    text: ['The bubble of gum has popped completely and gone back into the mouth. The power of confrontation dies out completely.', 'There is no oppression from the outside, and there is no longer the Eros.'],
  },
]

/** The three forms of Eros with the fills of the design file: linear, radial and angular gradients. */
function Eros({ kind, shape }: { kind: number; shape: { d: string; box: number[] } }) {
  const [x, y, w, h] = shape.box
  const id = `eros-${kind}-${Math.round(x)}`
  const transform = `translate(${x} ${y}) scale(${w} ${h})`
  return <g className={`trilogy-eros is-${STAGES[kind].id}`}>
    {kind === 0 && <>
      <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#b75a5a" /><stop offset=".395" stopColor="#fff" stopOpacity=".25" />
        <stop offset=".595" stopColor="#b75a5a" stopOpacity=".4" /><stop offset="1" stopColor="#e9442d" stopOpacity=".6" />
      </linearGradient>
      <path d={shape.d} fill={`url(#${id})`} />
    </>}
    {kind === 1 && <>
      <radialGradient id={id} gradientUnits="userSpaceOnUse" cx=".5" cy=".5" r=".5" gradientTransform={transform}>
        <stop offset=".05" stopColor="#ffe3e3" stopOpacity=".7" /><stop offset=".145" stopColor="#e33838" stopOpacity=".7" />
        <stop offset=".395" stopColor="#ed789b" stopOpacity=".55" /><stop offset=".65" stopColor="#ffd7d7" stopOpacity=".15" />
        <stop offset="1" stopColor="#e9867f" stopOpacity=".7" />
      </radialGradient>
      <path d={shape.d} fill={`url(#${id})`} />
    </>}
    {kind === 2 && <>
      <clipPath id={id}><path d={shape.d} /></clipPath>
      <g clipPath={`url(#${id})`}><image className="trilogy-sweep" href={`${dir}/conic.webp`} x={x - w * 0.1} y={y - h * 0.1} width={w * 1.2} height={h * 1.2} /></g>
    </>}
  </g>
}

/** A gum photo in its outline; `clip` is the round window of the photo. */
function Gum({ file, box: [x, y, w, h], outline, tint, clip }: { file: string; box: number[]; outline: string; tint?: string; clip?: number[] }) {
  return <>
    {clip && <clipPath id={`clip-${file}`}><circle cx={clip[0]} cy={clip[1]} r={clip[2]} /></clipPath>}
    <g clipPath={clip && `url(#clip-${file})`}><image href={`${dir}/${file}.webp`} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" opacity={tint ? 1 : 0.8} /></g>
    {tint && <path d={tint} fill="#d55e5e" fillOpacity=".43" />}
    <path d={outline} />
  </>
}

/** Icons per stage: centre of the artwork in the design file, label, artwork. Order: top left, top right, bottom right, bottom left. */
const ICONS: { at: number[]; label: string; art: ReactNode }[][] = [
  [
    { at: [662.5, 549], label: 'Germination of Eros', art: <Eros kind={0} shape={ART.icons[0]} /> },
    { at: [755.6, 606], label: 'Emotional curiosity', art: <path d={ART.eye} /> },
    { at: [663, 653.5], label: 'Starting to chew gum', art: <Gum file="gum-new" box={[627, 612, 74, 81]} outline={ART.gumOutline[0]} /> },
  ],
  [
    { at: [1327.5, 196.5], label: 'Repressed Eros', art: <Eros kind={1} shape={ART.icons[1]} /> },
    { at: [1456.4, 196.6], label: 'Confront', art: <path d={ART.confront} /> },
    { at: [1459, 313], label: 'Agonize', art: <path d={ART.agonize} /> },
    { at: [1329, 315.5], label: 'Blowing chewing gum', art: <Gum file="gum-blow" box={[1293.3, 269, 75.2, 86.6]} outline={ART.gumOutline[1]} clip={[1329, 315.5, 40.4]} /> },
  ],
  [
    { at: [1464.5, 606.5], label: 'Expire of Eros', art: <Eros kind={2} shape={ART.icons[2]} /> },
    { at: [1559.8, 658.6], label: 'Explode', art: <path d={ART.explode} /> },
    { at: [1501.5, 752.5], label: 'Collapse', art: <path d={ART.collapse} /> },
    { at: [1411.6, 691.8], label: 'Exploding chewing gum', art: <Gum file="gum-pop" box={[1365.7, 652, 88, 88]} outline={ART.gumOutline[2]} tint={ART.gumTint} clip={[1411.6, 691.8, 39.3]} /> },
  ],
]

/** The desktop board is 45 x 27 squares, the portrait one 17 wide and as tall as its content. Every block starts and ends on a grid line. */
const lines = (cols: number, rows: number) => [
  ...Array.from({ length: cols + 1 }, (_, i) => `M${i} 0V${rows}`),
  ...Array.from({ length: rows + 1 }, (_, i) => `M0 ${i}H${cols}`),
].join('')
const WIDE = { cols: 45, rows: 27, path: lines(45, 27) }
const TALL = { cols: 17, rows: 60, path: lines(17, 60) }

/** Icon circles in squares. Wide: a square of circles. Tall: one row, so that a whole stage fits one phone screen. */
function Icons({ stage, tall }: { stage: number; tall: boolean }) {
  const icons = ICONS[stage]
  const three = icons.length === 3
  const r = tall ? 1.5 : 2
  const spots = tall
    ? (three ? [2.5, 7.5, 12.5] : [1.75, 5.583, 9.417, 13.25]).map((x) => [x, 1.5])
    : three ? [[2, 3], [13, 3], [2, 8]] : [[2, 3], [13, 3], [13, 8], [2, 8]]
  const links = spots.map((from, i) => {
    if (tall && i === spots.length - 1) return ''
    const to = spots[(i + 1) % spots.length]
    const dx = to[0] - from[0], dy = to[1] - from[1], k = (r + 0.15) / Math.hypot(dx, dy)
    return `M${from[0] + dx * k} ${from[1] + dy * k}L${to[0] - dx * k} ${to[1] - dy * k}`
  }).join('')
  return <svg className="trilogy__icons" viewBox={tall ? '0 0 15 5' : '0 0 15 11'} role="group">
    <path className="trilogy__links" d={links} />
    {icons.map(({ at, label, art }, i) => {
      const [x, y] = spots[i]
      const words = label.split(' ')
      return <g className="trilogy__icon" style={{ animationDelay: `${i * 110}ms` }} key={label}>
        <circle cx={x} cy={y} r={r} />
        <g transform={`translate(${x} ${y}) scale(${r / 43.9}) translate(${-at[0]} ${-at[1]})`}>{art}</g>
        {tall
          ? <text textAnchor="middle"><tspan x={x} y="3.75">{words[0]}</tspan><tspan x={x} y="4.5">{words.slice(1).join(' ')}</tspan></text>
          : <text x={x < 7 ? 0 : 15} y={y < 5 ? 0.7 : 10.75} textAnchor={x < 7 ? 'start' : 'end'}>{label}</text>}
      </g>
    })}
  </svg>
}

const APEX = [[637.6, 894.5], [1120, 104], [1602.4, 894.5]]
/** The third of the triangle that belongs to a stage: centre, side middle, corner, side middle. */
const sector = (i: number) => {
  const half = (a: number[], b: number[]) => `${(a[0] + b[0]) / 2} ${(a[1] + b[1]) / 2}`
  return `M${C.join(' ')}L${half(APEX[i], APEX[(i + 2) % 3])}L${APEX[i].join(' ')}L${half(APEX[i], APEX[(i + 1) % 3])}Z`
}

/** The four hazy triangles of the portfolio board. Drawn dimmed once, then again at full strength around the lit corner. */
const haze = ART.triangles.map(({ d }, i) => <path d={d} fill={`url(#trilogy-haze-${i})`} key={i} />)

/** Measured centre of the ring of arrows, and centre of gravity of the triangle inside it. */
const RING = [663.09, 360.13]
const MARK = [662.5, 361.3]

/** The triangle of the portfolio board, unchanged, beside the content of one stage. Runs by itself until a visitor picks. */
export function Trilogy() {
  const root = useRef<HTMLDivElement>(null)
  const tall = useMediaQuery(PORTRAIT)
  const grid = tall ? TALL : WIDE
  const [turn, setTurn] = useState(0)
  const [auto, setAuto] = useState(() => typeof window !== 'undefined' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [seen, setSeen] = useState(false)
  const stage = turn % 3
  const running = auto && seen

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setSeen(entry.isIntersecting), { threshold: 0.4 })
    observer.observe(root.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!running) return
    const timer = window.setTimeout(() => setTurn((now) => now + 1), STAGE_MS)
    return () => clearTimeout(timer)
  }, [running, turn])

  /** Always turns forward, so the arrows of the cycle never run backwards. */
  const pick = (i: number) => { setAuto(false); setTurn((now) => now + ((i - (now % 3) + 3) % 3)) }

  const next = () => pick((stage + 1) % 3)

  return <div className="trilogy" ref={root}>
    <div className="trilogy__board">
      <div className="trilogy__sheet">
        <svg className="trilogy__grid" viewBox={`0 0 ${grid.cols} ${grid.rows}`} aria-hidden="true"><path d={grid.path} /></svg>

        <div className="trilogy__intro">
          <div className="story-sub"><h3>Trilogy</h3></div>
          <p>The entire work is a combination of three stages. They are the three stages of a person chewing gum and blowing bubbles, and they also correspond to the reaction of every person facing repressed Eros.</p>
        </div>

        {/* On phones this part is one screen: the picture on top, the stage switch under the thumb; a swipe turns the stage too. */}
        <div className="trilogy__stage" {...swipe((by) => pick((stage + by + 3) % 3))}>
        <svg className="trilogy__triangle" viewBox="637.6 104 964.8 790.5" role="img" aria-label="Triangle of three stages, each leading to the next: The Birth, The Confront, Expire">
          <defs>
            {ART.triangles.map(({ rx, ry }, i) => <radialGradient id={`trilogy-haze-${i}`} gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" gradientTransform={`translate(${C.join(' ')}) scale(${rx} ${ry})`} key={i}>
              <stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#b75a5a" stopOpacity=".35" />
            </radialGradient>)}
            {STAGES.map(({ id }, i) => <g key={id}>
              <radialGradient id={`trilogy-light-${i}`} gradientUnits="userSpaceOnUse" cx={APEX[i][0]} cy={APEX[i][1]} r="640">
                <stop offset=".5" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
              </radialGradient>
              <mask id={`trilogy-mask-${i}`} maskUnits="userSpaceOnUse" x="600" y="60" width="1040" height="880"><rect x="600" y="60" width="1040" height="880" fill={`url(#trilogy-light-${i})`} /></mask>
              <radialGradient id={`trilogy-glow-${i}`} gradientUnits="userSpaceOnUse" cx={APEX[i][0]} cy={APEX[i][1]} r="520">
                <stop offset="0" stopColor="#d9706c" stopOpacity=".55" /><stop offset="1" stopColor="#d9706c" stopOpacity="0" />
              </radialGradient>
            </g>)}
          </defs>
          <g className="trilogy__shade">{haze}</g>
          {STAGES.map(({ id }, i) => <g className={`trilogy__light ${i === stage ? 'is-lit' : ''}`} key={id}>
            <g mask={`url(#trilogy-mask-${i})`}>{haze}</g>
            <path d={ART.triangles[0].d} fill={`url(#trilogy-glow-${i})`} />
          </g>)}
          {STAGES.map(({ id }, i) => <g className={`trilogy__third ${i === stage ? 'is-lit' : ''}`} key={id}>
            <path className="trilogy__bar" d={ART.bars[i]} />
            <path className="trilogy__cell" d={ART.cells[i]} />
            <Eros kind={i} shape={ART.eros[i]} />
            <path className="trilogy__hit" d={sector(i)} onClick={() => pick(i)} />
          </g>)}
          <g className="trilogy__names">
            <text className={stage === 0 ? 'is-lit' : ''} x="957" y="727">The Birth</text>
            <text className={stage === 1 ? 'is-lit' : ''} transform="translate(1068 503) rotate(-60)">Confront</text>
            <text className={stage === 2 ? 'is-lit' : ''} transform="translate(1262 660) rotate(60)">Expire</text>
          </g>
        </svg>

        <div className="trilogy__panel">
          <div className="trilogy__tabs cells" role="group" aria-label="Stage">
            {STAGES.map(({ id, name }, i) => <button type="button" className={i === stage && running ? 'frame is-running' : 'frame'} style={{ animationDuration: `${STAGE_MS}ms` }} aria-pressed={i === stage} onClick={() => pick(i)} key={id}>{name}</button>)}
          </div>
          <div className="trilogy__text" key={stage}>{STAGES[stage].text.map((line) => <p key={line}>{line}</p>)}</div>
          <Icons stage={stage} tall={tall} key={`icons-${stage}`} />
        </div>
        </div>

        <button type="button" className="trilogy__cycle" onClick={next} aria-label="Next stage">
          <svg viewBox={`${RING[0] - 37} ${RING[1] - 37} 74 74`} aria-hidden="true">
            <path className="trilogy__arrows" style={{ transformOrigin: `${RING[0]}px ${RING[1]}px`, transform: `rotate(${turn * 120}deg)` }} d={ART.cycle} />
            <path transform={`translate(${RING[0] - MARK[0]} ${RING[1] - MARK[1]})`} d={ART.cycleMark} fill="#d48686" fillOpacity=".6" />
          </svg>
          <span>The three stages are each other’s starting point, and the end of Expire is also the beginning of a new cycle.</span>
        </button>
      </div>
    </div>
  </div>
}
