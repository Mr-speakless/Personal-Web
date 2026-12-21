import { useState } from 'react'
import { journeyCaveat, journeyPhases } from '../../content/scriptyResearch'
import './scripty.css'

// Curve geometry in SVG units (viewBox 600 × 100): one column per phase, score 1–5 maps to bottom–top.
const W = 600
const H = 100
const PAD = 12
const x = (i: number) => ((i + 0.5) / journeyPhases.length) * W
const y = (score: number) => PAD + ((5 - score) / 4) * (H - 2 * PAD)
const curve = journeyPhases.map((p, i) => {
  if (i === 0) return `M ${x(0)} ${y(p.score)}`
  const mid = (x(i - 1) + x(i)) / 2
  return `C ${mid} ${y(journeyPhases[i - 1].score)} ${mid} ${y(p.score)} ${x(i)} ${y(p.score)}`
}).join(' ')

/** Black-and-white, condensed user journey map: pick a phase to read its touchpoints, actions, thoughts and opportunity. */
export function JourneyMap() {
  const [open, setOpen] = useState<number | null>(4)
  const phase = open === null ? null : journeyPhases[open]
  return <div className="journey">
    <div className="journey__curve" aria-hidden="true">
      <span className="journey__axis journey__axis--top">5 positive</span>
      <span className="journey__axis journey__axis--bottom">1 difficult</span>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none">
        {[1, 2, 3, 4, 5].map((s) => <line key={s} x1="0" x2={W} y1={y(s)} y2={y(s)} className="journey__grid" />)}
        <path d={curve} className="journey__line" />
      </svg>
      {journeyPhases.map((p, i) => <span key={p.number} className={`journey__dot ${open === i ? 'journey__dot--active' : ''}`} style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(p.score) / H) * 100}%` }}><b>{p.score}</b></span>)}
    </div>
    <div className="journey__phases" role="group" aria-label="Journey phases">
      {journeyPhases.map((p, i) => <button type="button" key={p.number} className={`journey__phase frame ${open === i ? 'journey__phase--active' : ''}`} aria-expanded={open === i} aria-controls="journey-panel" onClick={() => setOpen(open === i ? null : i)}>
        <span className="journey__number">{p.number}</span>
        <span className="journey__title">{p.title}</span>
        <span className="journey__mood">{p.mood}</span>
        <span className="journey__toggle" aria-hidden="true">{open === i ? '−' : '+'}</span>
      </button>)}
    </div>
    <div id="journey-panel" className="journey__panel" role="region" aria-label={phase ? `Phase ${phase.number}: ${phase.title}` : 'Phase details'} hidden={!phase}>
      {phase && <div className="journey__cells">
        <div className="journey__cell frame"><h4>Touchpoints &amp; friction</h4><p>{phase.touchpoints}</p></div>
        <div className="journey__cell frame"><h4>Actions</h4><p>{phase.actions}</p></div>
        <div className="journey__cell frame"><h4>Thoughts &amp; needs</h4><p>{phase.thoughts}</p></div>
        <div className="journey__cell journey__cell--opportunity frame"><h4>Opportunity</h4><p>{phase.opportunity}</p></div>
      </div>}
    </div>
    <p className="journey__caveat">{journeyCaveat}</p>
  </div>
}
