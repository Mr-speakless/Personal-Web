import { useRef, useState } from 'react'
import type { CapeAsset } from '../../content/capeAssets'
import { Art } from './Art'
import { keepInView } from './keepInView'

type Row = [string, string, string]
const SITES = ['Shoulder', 'Neck', 'Back'] as const
const TESTS: { id: string; tab: string; verdict: string; alt: string; rows: Row[]; average: Row }[] = [
  { id: 'test-proper', tab: 'Sitting upright', verdict: 'Proper posture', alt: 'Sitting upright', rows: [['51.96', '-55.24', '-23.976'], ['54.76', '-52.10', '-26.324'], ['53.22', '-50.76', '-22.335']], average: ['53.313', '-52.454', '-24.211'] },
  { id: 'test-lean', tab: 'Slouching', verdict: 'Improper posture', alt: 'Slouching', rows: [['-12.805', '-21.835', '-5.02'], ['-10.65', '-19.72', '-7.657'], ['-11.223', '-20.77', '-3.68']], average: ['-11.559', '-20.775', '-5.452'] },
  { id: 'test-phone', tab: 'Using a phone', verdict: 'Improper posture', alt: 'Bending over a phone', rows: [['-20.1', '9.22', '10.55'], ['-23.42', '10.67', '8.42'], ['-24.44', '13.78', '9.07']], average: ['-22.653', '11.22', '9.346'] },
]
/** Measured extremes and the proper range inside them, in degrees. `site`: column in the readings. `x`/`y`: sensor on the 400 × 300 harness picture. */
const THRESHOLDS = [
  { site: 1, name: 'Neck', sensor: 'Seventh cervical vertebra', full: [-65.4, 14.22], proper: [-54.32, -50.32], x: 198, y: 118 },
  { site: 0, name: 'Shoulder', sensor: 'Trapezius acromion', full: [-27, 57.44], proper: [50.24, 55.46], x: 347, y: 124 },
  { site: 2, name: 'Back', sensor: 'Scapula', full: [-30.3, 13.52], proper: [-24.46, -20], x: 358, y: 245 },
]
const minus = (value: string | number) => String(value).replaceAll('-', '−')

/** Range as drawn in the portfolio: bracket = improper range, hatched block = proper range. The marker is the chosen posture's average. */
function Threshold({ item, average }: { item: (typeof THRESHOLDS)[number]; average: string }) {
  const [low, high] = item.full
  const at = (value: number) => (value - low) / (high - low) * 100
  const value = Number(average), proper = value >= item.proper[0] && value <= item.proper[1]
  return <section className={`cape-threshold is-${item.name.toLowerCase()} ${proper ? 'is-proper-now' : ''}`}>
    <h4><span>Threshold for </span><b>{item.name.toLowerCase()}</b><span> data</span><strong>{minus(average)}</strong><em>{proper ? 'In range' : 'Out of range'}</em></h4>
    <div className="cape-threshold__range">
      <i style={{ left: `${at(item.proper[0])}%`, right: `${100 - at(item.proper[1])}%` }} />
      <b className={proper ? '' : 'is-off'} style={{ left: `${at(value)}%` }}><span style={{ transform: `translateX(-${at(value)}%)` }}>{minus(average)}</span></b>
    </div>
    <p><span>{minus(low)}</span><span>Proper {minus(item.proper[0])} to {minus(item.proper[1])}</span><span>{minus(high)}</span></p>
  </section>
}

/**
 * Pick a posture: photos, readings, bars and the three thresholds change together, all inside one screen.
 * Small screens keep what answers the question (photo, three ranges, in or out) and fold the raw readings away.
 */
export function PrototypeTest() {
  const [active, setActive] = useState(0), [readings, setReadings] = useState(false)
  const bench = useRef<HTMLDivElement>(null)
  const test = TESTS[active]
  const choose = (i: number) => { setActive(i); keepInView(bench.current?.querySelector('.cape-tabs'), bench.current?.querySelector('.cape-threshold.is-back')) }
  return <div ref={bench} className={`cape-col cape-bench ${readings ? 'has-readings' : ''}`}>
    <div className="cape-tabs cells">{TESTS.map((item, i) => <button type="button" className="frame" key={item.id} aria-pressed={i === active} onClick={() => choose(i)}><span>{String(i + 1).padStart(2, '0')}</span>{item.tab}<em>{item.verdict}</em></button>)}</div>
    <div className="cape-bench__top">
      <div className="cape-bench__photo">{TESTS.map((item, i) => <Art key={item.id} name={item.id as CapeAsset} alt={i === active ? item.alt : ''} className={i === active ? 'is-on' : ''} />)}</div>
      <div className="cape-bench__details">{[1, 2, 3].map((n) => <Art key={n} name={`${test.id}-${n}` as CapeAsset} alt={`${test.alt}, detail ${n}`} />)}</div>
      <div className="cape-bench__data">
        <table>
          <caption>Angle data for {test.verdict.toLowerCase()}</caption>
          <thead><tr><th scope="col">Test</th>{SITES.map((site) => <th scope="col" key={site}>{site}</th>)}</tr></thead>
          <tbody>
            {test.rows.map((row, i) => <tr key={i}><th scope="row">{i + 1}<i className={`cape-tone-${i + 1}`} /></th>{row.map((value, c) => <td key={c}>{minus(value)}</td>)}</tr>)}
            <tr><th scope="row">Average</th>{test.average.map((value, c) => <td key={c}>{minus(value)}</td>)}</tr>
          </tbody>
        </table>
        <div className="cape-bars" aria-hidden="true">
          <p><span>60</span><span>0</span><span>−60</span></p>
          {SITES.map((site, c) => <div key={site}>{test.rows.map((row, i) => {
            const value = Number(row[c])
            return <i key={i} className={`cape-tone-${i + 1}`} style={{ top: `${(60 - Math.max(0, value)) / 1.2}%`, height: `${Math.abs(value) / 1.2}%` }} />
          })}</div>)}
        </div>
      </div>
    </div>
    <div className="cape-bench__fit">
      <div><Threshold item={THRESHOLDS[0]} average={test.average[THRESHOLDS[0].site]} />
        <ul><li><i className="is-full" />Improper range</li><li><i className="is-proper" />Proper range</li><li><i className="is-now" />{test.tab}, average</li></ul></div>
      <figure><Art name="mannequin" alt="Prototype harness on a dress form: sensors on the seventh cervical vertebra, the acromion and the scapula" />
        <svg viewBox="0 0 400 300" aria-hidden="true">
          <path d="M-28 .5H36L180 106" /><path d="M428 .5H400L360 106" /><path d="M428 156.5H404L374 226" />
          {THRESHOLDS.map((item) => <rect key={item.name} x={item.x - 19.5} y={item.y - 19.5} width="38" height="38" />)}
          {THRESHOLDS.map((item) => <text key={item.name} x={item.x} y={item.y + (item.name === 'Back' ? 38 : -28)} textAnchor="middle">{item.name}</text>)}
        </svg></figure>
      <div><Threshold item={THRESHOLDS[1]} average={test.average[THRESHOLDS[1].site]} /><Threshold item={THRESHOLDS[2]} average={test.average[THRESHOLDS[2].site]} /></div>
    </div>
    <button type="button" className="cape-bench__more" aria-expanded={readings} onClick={() => setReadings(!readings)}>All readings</button>
  </div>
}
