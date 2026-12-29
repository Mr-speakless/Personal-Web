import { Art } from './Art'

/** `x`/`y`: point on the 750 × 600 back picture (rendered from the project's body model). `row`: height of its label. */
const POSITIONS = [
  { name: 'Seventh cervical vertebra', angle: 'Neck angle', x: 205, y: 166, row: 60 },
  { name: 'Trapezius acromion', angle: 'Shoulder angle', x: 528, y: 249, row: 230 },
  { name: 'Scapula', angle: 'Back angle', x: 388, y: 395, row: 400 },
]

/** Where the three sensors sit, labelled as on the portfolio's card. */
export function SensorPositions() {
  return <figure className="cape-positions">
    <Art name="back" alt="Upper back with the seventh cervical vertebra, the trapezius acromion and the scapula marked" />
    <svg viewBox="0 0 1172 600" aria-hidden="true">{POSITIONS.map((item) => <g key={item.name}>
      <path d={`M${item.x} ${item.y}L${Math.max(item.x + 60, 640)} ${item.row}H1144`} /><circle cx={item.x} cy={item.y} r="17" />
    </g>)}</svg>
    <ul>{POSITIONS.map((item) => <li key={item.name} style={{ top: `${item.row / 6}%` }}>{item.name}<span>{item.angle}</span></li>)}</ul>
  </figure>
}
