import type { CapeAsset } from '../../content/capeAssets'
import { Art } from './Art'

/** `pivot` and `tips` of the angle fan, on the 1400 × 1200 canvas shared by the photos. */
const ANGLES: { id: 'back' | 'neck' | 'shoulder'; name: string; alt: string; text: string; pivot: string; tips: string[] }[] = [
  { id: 'back', name: 'Back', alt: 'Overlaid positions of the shoulder blades', text: 'A good back angle is always contracted backward, so that the shoulder blades are tight and the back is straight.', pivot: '841 886', tips: ['1284 666', '1293 707', '1293 730', '1301 770', '1304 802'] },
  { id: 'neck', name: 'Neck', alt: 'Overlaid head positions from the side', text: 'A good cervical angle keeps the head upright and avoids excessive flexion and stress on the sternocleidomastoid muscles.', pivot: '1021 930', tips: ['522 664', '655 482', '816 382', '982 333', '1121 333'] },
  { id: 'shoulder', name: 'Shoulder', alt: 'Overlaid head positions from the front', text: 'A good shoulder angle keeps the head in a neutral position. This also prevents straining and congestion of the trapezius muscles.', pivot: '802 692', tips: ['1188 388', '1267 484', '1325 695', '1302 823', '1252 922', '1217 1001'] },
]

/** The portfolio's own composites, untouched. */
export function CriticalAngles() {
  return <div className="cape-col cape-angles">{ANGLES.map((angle) => <figure key={angle.id}>
    <div>
      <Art name={`angle-${angle.id}` as CapeAsset} alt={`${angle.name} angle. ${angle.alt}`} />
      <svg viewBox="0 0 1400 1200" aria-hidden="true">{angle.tips.map((tip) => <path key={tip} d={`M${angle.pivot}L${tip}`} />)}</svg>
    </div>
    <figcaption><h4>{angle.name}</h4><p>{angle.text}</p></figcaption>
  </figure>)}</div>
}
