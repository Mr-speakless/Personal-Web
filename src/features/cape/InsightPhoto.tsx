import { useState } from 'react'
import type { CapeAsset } from '../../content/capeAssets'
import { Art } from './Art'

const DRIP = 'M0.34 0C0.22 3.45 -1.32 10.66 3.28 12.3C9.8 14.63 18.69 7.81 23.81 13.65C26.25 16.44 26.53 21.06 26.53 24.56'
/** Areas outlined in the portfolio file, on the photo's 267 × 180 box. */
const INSIGHTS: { icon: CapeAsset; color: string; text: string; shapes: [string, string][] }[] = [
  { icon: 'icon-cold', color: '#8fd6e2', text: 'Cold air conditioning', shapes: [['M0 2C0 0.9 0.9 0 2 0H251L2.22 27.75C1.04 27.88 0 26.96 0 25.76Z', ''], [DRIP, 'translate(115.75 28.03) rotate(17.15 13.27 12.28)'], [DRIP, 'translate(136.15 23.29) rotate(17.15 13.27 12.28)'], [DRIP, 'translate(158.16 18.65) rotate(17.15 13.27 12.28)']] },
  { icon: 'icon-desktop', color: '#d9a35a', text: 'Messy desktop', shapes: [['M128.3 25.9H107.1C106.2 25.9 105.4 25.2 105.2 24.3L101.8 10C101.6 9.2 100.9 8.6 100 8.5L2.4 .2C1.2 .1 .1 1.2 .3 2.4L14.3 122.3C14.4 123.1 14.9 123.8 15.7 124L31.5 128.6C32 128.7 32.4 129.1 32.7 129.6L36 136.1C36.5 137.2 37.7 137.5 38.7 137L41.1 135.7C41.7 135.3 42.1 134.7 42.1 134V118.7C42.1 117.9 42.6 117.1 43.5 116.8L104.9 96.2C105.3 96.1 105.7 96.1 106.1 96.2L124 101.6C124.3 101.7 124.7 101.7 125.1 101.6L142.7 96.5C143.6 96.2 144.1 95.4 144.1 94.5V90.6C144.1 89.5 145 88.6 146.1 88.6H152.6L173.8 93.5C174.4 93.7 175 93.5 175.4 93.2L186 85.9L189.4 84.7C190.7 84.3 191.3 82.8 190.5 81.7L176.2 59.7C176 59.4 175.9 59 175.9 58.6V49.7C175.9 48.6 175 47.7 173.9 47.7H170.4C169.3 47.7 168.4 46.8 168.4 45.7V27.9C168.4 26.8 167.5 25.9 166.4 25.9H159.4C158.3 25.9 157.4 25 157.4 23.9V21C157.4 19.9 156.5 19 155.4 19H132.3C131.2 19 130.3 19.9 130.3 21V23.9C130.3 25 129.4 25.9 128.3 25.9Z', 'translate(3 34)']] },
  { icon: 'icon-cape', color: '#ea9f8a', text: 'Capes are already worn at the desk', shapes: [['M0 77.6C0 69.5 7.5 64.9 12.2 65.4C15.1 63.1 22 65.4 25.5 67.8C26.6 67.2 26.6 61.4 38.2 59.1C43.4 52.7 50.4 52.7 56.8 52.1C57.9 49.3 61.4 42.3 74.7 38.8C72.4 33.1 78.8 25.5 90.9 26.7C112.2 2.6 126.6 1.3 139.3 .1C152.3 -1.1 161 9.9 161 12.8V65.4L159.3 88H9.3C7 86.7 1.9 82.7 0 77.6Z', 'translate(106 92)']] },
]

/** The desk photo with its three findings; the list and the outlines point at each other. */
export function InsightPhoto() {
  const [active, setActive] = useState<number | null>(null)
  return <div className={`cape-col cape-insight ${active === null ? '' : 'has-active'}`} onPointerLeave={(event) => { if (event.pointerType === 'mouse') setActive(null) }}>
    <figure><Art name="desk" alt="An office desk: monitor and clutter, air conditioning above, a colleague wrapped in a cape" />
      <svg viewBox="0 0 267 180" aria-hidden="true">{INSIGHTS.map((item, i) => <g key={item.text} style={{ color: item.color }} className={i === active ? 'is-on' : ''} onPointerEnter={() => setActive(i)}>
        {item.shapes.map(([d, transform], n) => <path key={n} d={d} transform={transform} className={d === DRIP ? 'is-line' : ''} />)}
      </g>)}</svg>
    </figure>
    <ul>{INSIGHTS.map((item, i) => <li key={item.text} style={{ borderColor: item.color }}><button type="button" aria-pressed={i === active} onClick={() => setActive(i)} onFocus={() => setActive(i)} onPointerEnter={() => setActive(i)}><Art name={item.icon} />{item.text}</button></li>)}</ul>
  </div>
}
