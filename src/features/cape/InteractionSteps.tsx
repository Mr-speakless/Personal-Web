import { Character } from './Character'
import { characterOutlines } from './characterOutlines'

/** Detect → calculate → judge → correct, each step playing the character's own animation. */
export function InteractionSteps() {
  return <ol className="cape-col cape-steps">
    <li><div className="cape-steps__wear">
      <svg viewBox="0 0 1000 1125" aria-hidden="true"><path d={characterOutlines.front} /><g>{[60, 105, 150].map((r) => <path key={r} d={`M${740 + r * 0.8} ${380 - r * 0.8}A${r * 1.13} ${r * 1.13} 0 0 1 ${740 + r * 0.8} ${380 + r * 0.8}`} />)}</g></svg>
      <img src="/assets/figma/cape/characters/orange-front.webp" width="960" height="1080" alt="Character wearing the cape while it sends data" loading="lazy" />
    </div><h4>Detecting</h4><p>The cape detects the posture data.</p></li>
    <li><div><Character name="orange" loop="sink" label="Character slowly slouching" /></div><h4>Calculating <span>&gt;3min</span></h4><p>The computer analyzes the angles.</p></li>
    <li><div><Character name="orange" slouch={1} target label="Reminder window showing the slouch and the upright outline" /></div><h4>Judging</h4><p>The interface shows how to correct it.</p></li>
    <li><div><Character name="orange" loop="rise" label="Character sitting up again" /></div><h4>Correcting</h4><p>The window disappears once the posture is correct.</p></li>
  </ol>
}
