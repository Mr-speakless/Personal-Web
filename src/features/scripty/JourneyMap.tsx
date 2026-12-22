import { useState } from 'react'
import { journeyPhases } from '../../content/scriptyResearch'
import './scripty.css'

// Curve geometry in SVG units (viewBox 600 × 100): one column per phase, score 1–5 maps to bottom–top.
const W = 600
const H = 100
const PAD = 14
const x = (i: number) => ((i + 0.5) / journeyPhases.length) * W
const y = (score: number) => PAD + ((5 - score) / 4) * (H - 2 * PAD)
const curve = journeyPhases.map((p, i) => {
  if (i === 0) return `M ${x(0)} ${y(p.score)}`
  const mid = (x(i - 1) + x(i)) / 2
  return `C ${mid} ${y(journeyPhases[i - 1].score)} ${mid} ${y(p.score)} ${x(i)} ${y(p.score)}`
}).join(' ')

/**
 * One framed, black-and-white user journey map: step bar on top, emotion table in the middle
 * (curve + score + mood per step), the selected step's details at the bottom.
 */
export function JourneyMap() {
  const [open, setOpen] = useState(4)
  const phase = journeyPhases[open]
  return <div className="journey frame">
    <div className="journey__steps" role="group" aria-label="Journey steps">
      {journeyPhases.map((p, i) => <button type="button" key={p.number} className={`journey__step frame ${open === i ? 'journey__step--active' : ''}`} aria-pressed={open === i} aria-controls="journey-detail" onClick={() => setOpen(i)}>
        <span className="journey__number">{p.number}</span><span className="journey__title">{p.title}</span>
      </button>)}
    </div>
    <div className="journey__table">
      <div className="journey__curve frame" aria-hidden="true">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
          {[1, 2, 3, 4, 5].map((s) => <line key={s} x1="0" x2={W} y1={y(s)} y2={y(s)} className="journey__grid" />)}
          <path d={curve} className="journey__line" />
        </svg>
        {journeyPhases.map((p, i) => <span key={p.number} className={`journey__dot ${open === i ? 'journey__dot--active' : ''}`} style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(p.score) / H) * 100}%` }} />)}
      </div>
      <div className="journey__moods">
        {journeyPhases.map((p, i) => <button type="button" key={p.number} className={`journey__mood frame ${open === i ? 'journey__mood--active' : ''}`} tabIndex={-1} aria-hidden="true" onClick={() => setOpen(i)}>
          <b>{p.score}</b><span className="journey__moodtext">{p.mood}</span>
        </button>)}
      </div>
    </div>
    <div id="journey-detail" className="journey__detail" role="region" aria-label={`Step ${phase.number}: ${phase.title}`}>
      {/* Phones hide titles in the six-column bar, so the selected step is named here. */}
      <div className="journey__summary frame"><h4>{phase.number} · {phase.title}</h4><p>{phase.mood}</p></div>
      <div className="journey__cell frame"><h4>Touchpoints &amp; friction</h4><p>{phase.touchpoints}</p></div>
      <div className="journey__cell frame"><h4>Actions</h4><p>{phase.actions}</p></div>
      <div className="journey__cell frame"><h4>Thoughts &amp; needs</h4><p>{phase.thoughts}</p></div>
      <div className="journey__cell frame"><h4>Opportunity</h4><p>{phase.opportunity}</p></div>
    </div>
  </div>
}
