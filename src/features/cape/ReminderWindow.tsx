import { useRef, useState } from 'react'
import { Character, type CharacterName } from './Character'
import { keepInView } from './keepInView'

const STEPS = [
  { label: 'Start', note: 'Start a session. The window closes and stays out of the way.' },
  { label: 'Slouch', note: 'An improper posture brings up the window. The dotted outline shows where to sit.' },
  { label: 'Sit upright', note: 'Neck, shoulder and back are checked off, and the window disappears.' },
]
const CHARACTERS: CharacterName[] = ['yellow', 'blue', 'orange', 'green']
/** Close-ups under the figure. `x`/`y`: centre of the crop on the slouched frame, 0–1. `arrow`: the direction to move. */
const SITES = [
  { name: 'Neck', x: 0.47, y: 0.5, arrow: 'M14 30C24 28 30 22 33 12M26 15L33 11L36 19' },
  { name: 'Shoulder', x: 0.56, y: 0.62, arrow: 'M24 34V10M17 17L24 9L31 17' },
  { name: 'Back', x: 0.74, y: 0.66, arrow: 'M10 32C14 20 22 14 34 13M27 7L35 13L28 20' },
]
/** Crop box height in px, and how large the whole frame is drawn behind it. */
const CROP = { height: 76, frame: 300 }

/** The app, playable: choose a character, then slouch and sit up again. Drawn in HTML so the figure inside can move. */
export function ReminderWindow() {
  const [step, setStep] = useState(1)
  const [name, setName] = useState<CharacterName>('yellow')
  const root = useRef<HTMLDivElement>(null)
  const show = () => keepInView(root.current?.querySelector('.cape-window__stage'), root.current?.querySelector('.cape-deck'))
  /** Tapping the front card of the fan deals the next one; on phones the characters stand in a row and nothing is in front. */
  const pick = (item: CharacterName) => {
    const again = item === name && !window.matchMedia('(max-width: 640px)').matches
    setName(again ? CHARACTERS[(CHARACTERS.indexOf(item) + 1) % CHARACTERS.length] : item); show()
  }
  const front = `/assets/figma/cape/characters/${name}-front.webp`
  return <div ref={root} className={`cape-col cape-interface is-${name}`}>
    <div className="cape-window">
      <div className="cape-window__stage">
        {step === 0 ? <div className="cape-app cape-app--start"><img src={front} width="960" height="1080" alt="Chosen character on the start window" /><button type="button" onClick={() => setStep(1)}>START!</button></div>
          : <div className="cape-app">
            <p><span>Last reminder: 12 min</span>13:15</p>
            <Character name={name} slouch={step === 1 ? 1 : 0} target={step === 1} label={step === 1 ? 'Character slouching, with the upright pose outlined' : 'Character sitting upright'} />
            <ul className={step === 2 ? 'is-done' : ''}>{SITES.map((site) => <li key={site.name}>
              <div style={{ backgroundImage: `url(/assets/figma/cape/characters/${name}-15.webp)`, backgroundSize: CROP.frame, backgroundPosition: `calc(50% + ${(0.5 - site.x) * CROP.frame}px) ${CROP.height / 2 - site.y * CROP.frame}px` }}>
                <svg viewBox="0 0 48 48" aria-hidden="true"><path d={step === 2 ? 'M12 25L21 34L37 14' : site.arrow} /></svg></div>{site.name}</li>)}</ul>
          </div>}
      </div>
      <div className="cape-window__steps">{STEPS.map((item, i) => <button type="button" key={item.label} aria-pressed={i === step} onClick={() => { setStep(i); show() }}>{item.label}</button>)}</div>
      <p aria-live="polite">{STEPS[step].note}</p>
    </div>
    <div className="cape-interface__side">
      <figure><div className="cape-deck">{CHARACTERS.map((item, i) => {
        const place = (i - CHARACTERS.indexOf(name) + CHARACTERS.length) % CHARACTERS.length
        return <button type="button" key={item} className={`is-${item}`} data-place={place} aria-pressed={place === 0} aria-label={`Character in ${item}`} onClick={() => pick(item)}><span><img src={`/assets/figma/cape/characters/${item}-front.webp`} width="960" height="1080" alt="" loading="lazy" /></span></button>
      })}</div><figcaption>Users can choose from a variety of characters for a personalized experience.</figcaption></figure>
    </div>
  </div>
}
