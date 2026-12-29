import type { ReactNode } from 'react'
import type { CapeAsset } from '../content/capeAssets'
import { media } from '../content/media'
import { Art } from '../features/cape/Art'
import { CriticalAngles } from '../features/cape/CriticalAngles'
import { InsightPhoto } from '../features/cape/InsightPhoto'
import { InteractionSteps } from '../features/cape/InteractionSteps'
import { PostureRecord } from '../features/cape/PostureRecord'
import { PracticeRecord } from '../features/cape/PracticeRecord'
import { ProductFilm } from '../features/cape/ProductFilm'
import { PrototypeTest } from '../features/cape/PrototypeTest'
import { ReminderWindow } from '../features/cape/ReminderWindow'
import { SensorPositions } from '../features/cape/SensorPositions'
import { SittingWall } from '../features/cape/SittingWall'
import './CapeStory.css'

const Heading = ({ children }: { children: ReactNode }) => <div className="story-heading"><h2>{children}</h2></div>
const Sub = ({ children }: { children: ReactNode }) => <div className="story-sub cape-sub"><h3>{children}</h3></div>
const Text = ({ children }: { children: ReactNode }) => <div className="story-paragraphs">{children}</div>

/** Minutes at which the brother stepped in. */
const reminders = [3, 7, 14, 20, 30]
/** Marks from the portfolio file's comparison cards. */
const sensors: { name: string; art: CapeAsset; alt: string; marks: [boolean, boolean, boolean] }[] = [
  { name: 'Muscle electrodes', art: 'emg', alt: 'Muscle electrodes with their board', marks: [false, true, false] },
  { name: 'Flex and pressure sensors', art: 'flex-sensors', alt: 'Flex and pressure sensors', marks: [true, true, false] },
  { name: 'Inertial measurement unit (IMU)', art: 'imu-front', alt: 'Inertial measurement unit with its three axes', marks: [true, true, true] },
]
const concepts: { icon: CapeAsset; name: string; text: string }[] = [
  { icon: 'icon-cloud', name: 'Cloud', text: 'represents softness' },
  { icon: 'icon-wind', name: 'Wind', text: 'represents lightness' },
  { icon: 'icon-water', name: 'Water', text: 'represents shape' },
]
const stories = [
  'Long hours at the computer end in a sore neck.', 'A friend helps put CAPE on.',
  'A pop-up and a vibration correct the posture.', 'Time in good posture grows.',
]

const workFlowLabel = 'The IMU gives accelerometer and gyroscope data to the microcontroller with its Bluetooth module; a temporary library feeds back into the microcontroller and the result is the angle.'
/** From accelerometer and gyroscope readings to one angle ("Work Flow" in the portfolio): left to right, and top to bottom on phones. */
function WorkFlow() {
  const box = (x: number, y: number, w: number, label: string, kind = 'rect', h = 60) => <g key={label}>
    {kind === 'end' ? <rect x={x} y={y} width={w} height={h} rx={h / 2} />
      : kind === 'data' ? <path d={`M${x + h * 0.3} ${y}H${x + w}L${x + w - h * 0.3} ${y + h}H${x}Z`} />
        : <rect x={x} y={y} width={w} height={h} />}
    <text x={x + w / 2} y={y + h / 2 + (h > 50 ? 7 : 5)} textAnchor="middle">{label}</text>
  </g>
  return <><svg className="cape-col cape-workflow is-wide" viewBox="0 0 1200 262" role="img" aria-label={workFlowLabel}>
    <defs><marker id="cape-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1 1L9 5L1 9" /></marker></defs>
    <g className="cape-workflow__lines">
      <path d="M141 131H171V71H208" /><path d="M171 131V191H200" />
      <path d="M408 71H438V131H478" /><path className="is-plain" d="M400 191H438V131" />
      <path d="M660 131H738" /><path d="M920 131H1066" />
      <path d="M830 101V41H570V98" /><path className="is-plain" d="M570 161V201" />
    </g>
    {box(1, 101, 140, 'IMU working', 'end')}{box(200, 41, 210, 'Accelerometer data', 'data')}{box(200, 161, 210, 'Gyroscope data', 'data')}
    {box(480, 101, 180, 'Microcontroller')}{box(480, 201, 180, 'Bluetooth module')}{box(740, 101, 180, 'Temporary library')}{box(1069, 101, 130, 'Angle', 'end')}
  </svg>
  <svg className="cape-col cape-workflow is-tall" viewBox="0 0 360 346" role="img" aria-label={workFlowLabel}>
    <defs><marker id="cape-arrow-tall" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M1 1L9 5L1 9" /></marker></defs>
    <g className="cape-workflow__lines">
      <path d="M180 49V73H84V97" /><path d="M180 73H276V97" />
      <path d="M276 147V195" /><path className="is-plain" d="M84 147V171H276" /><path className="is-plain" d="M167 221H193" />
      <path d="M250 245V295" /><path d="M302 297V247" /><path d="M193 321H169" />
    </g>
    {box(105, 1, 150, 'IMU working', 'end', 48)}{box(1, 99, 166, 'Accelerometer data', 'data', 48)}{box(193, 99, 166, 'Gyroscope data', 'data', 48)}
    {box(1, 197, 166, 'Bluetooth module', 'rect', 48)}{box(193, 197, 166, 'Microcontroller', 'rect', 48)}{box(1, 297, 166, 'Angle', 'end', 48)}{box(193, 297, 166, 'Temporary library', 'rect', 48)}
  </svg></>
}

/**
 * CAPE body, in the portfolio's own order. Everything sits on the site's 1200px column with 28px gaps, split only into
 * halves, thirds or quarters; the sitting wall and the worn product are the two full-width moments.
 */
export function CapeStory() {
  return <div className="cape">
    <section className="cape-band cape-opening">
      <Art name="product" alt="CAPE: two knitted shoulder wings joined by a center island" className="cape-col" />
      <div className="story-note"><h2>Care And Posture Enhancement</h2></div>
      <div className="cape-col cape-halves">
        <div><h3>Background &amp; Research</h3><p>Extended computer use can aggravate neck and shoulder problems. Still, the market lacks suitable solutions that help people build good sitting habits.</p></div>
        <div><h3>Vision</h3><p>The initiative aims to help users form a long-term healthy sitting pattern, without neck and shoulder discomfort or long-term reliance on assistive devices.</p></div>
      </div>
    </section>

    <section className="cape-band">
      <Heading>Inspiration</Heading>
      <Sub>Shoulder and Neck Pain</Sub>
      <div className="cape-col cape-pain">
        <figure><Art name="pain" alt="Hunched over a laptop, with the neck marked A and the upper back marked B" />
          <span style={{ left: '38.5%', top: '32%' }}>A</span><span style={{ left: '30.5%', top: '56%' }}>B</span></figure>
        <div>
          <p>After interviewing my close coworkers, I found out why people get shoulder and neck pain so regularly: so many scenarios in our lives and work put us in positions where these problems are likely. And many times it&apos;s unavoidable.</p>
          <dl><div><dt>A</dt><dd>My neck feels sore from time to time, especially in front of the computer.</dd></div>
            <div><dt>B</dt><dd>My trapezius muscles are often congested due to prolonged overstraining.</dd></div></dl>
        </div>
      </div>

      <Sub>Self-Record</Sub>
      <Text><p>I tracked my study posture over four consecutive sessions, and the results are disappointing. On average, I maintained a correct sitting posture for only 15% of the time.</p></Text>
      <PostureRecord />
    </section>
    <section className="cape-band cape-band--rose">
      <Text><p>After further research and interviews, I discovered two key findings:</p></Text>
      <div className="cape-col cape-findings cells">
        <p className="frame"><span>01</span>People struggle to remain aware of their posture when they are focused on a task.</p>
        <p className="frame"><span>02</span>Individuals with good sitting posture maintain it through healthy habits, rather than relying on a supportive chair or other tools.</p>
      </div>
    </section>

    <section className="cape-band">
      <Heading>Posture Research</Heading>
      <Sub>The Critical Angles</Sub>
      <CriticalAngles />
    </section>
    <section className="cape-band cape-band--pink">
      <Sub>Observation</Sub>
      <Text><p>Of all the different positions I&apos;m used to and comfortable in, none of them is really the right one. The core problem behind shoulder and neck pain is the habit of sitting itself.</p></Text>
      <SittingWall />
      <Sub>Deliberate Practice</Sub>
      <div className="cape-col cape-practice">
        <div>
          <p>Deliberate practice, a key principle in the acquisition of expert performance, is the process of improving a skill by temporarily breaking habits and then replacing them with improved versions.</p>
          <p>People can&apos;t notice changes in their own body while they are concentrating. So I asked my brother to supervise me from the side and check whether my sitting posture was healthy.</p>
          <p>The final record shows that with the help of deliberate practice, I am really getting into good sitting habits!</p>
        </div>
        <figure>
          <Art name="watch" alt="My brother stands behind me and watches while I work at a laptop" />
          <ol>{reminders.map((min) => <li key={min} style={{ left: `${min / 32 * 100}%` }}>{min}<span> min</span></li>)}</ol>
          <figcaption>At each mark, my brother reminds me to adjust my sitting posture.</figcaption>
        </figure>
      </div>
    </section>
    <section className="cape-band cape-band--rose">
      <Sub>How Might We?</Sub>
      <div className="story-note"><p>Perhaps we could make a replacement for my brother: a fun product that helps me regulate my posture and reminds me to sit well.</p></div>
    </section>

    <section className="cape-band">
      <Heading>Sensor Detecting</Heading>
      <div className="cape-col cape-sensing">
        <section>
          <Sub>Sensors</Sub>
          <table>
            <thead><tr><td colSpan={2} />{['Wearability', 'Convenience', 'Precision'].map((label) => <th scope="col" key={label}>{label}</th>)}</tr></thead>
            <tbody>{sensors.map((sensor) => <tr key={sensor.name} className={sensor.marks.every(Boolean) ? 'is-chosen' : ''}>
              <td><Art name={sensor.art} alt={sensor.alt} /></td><th scope="row">{sensor.name}</th>
              {sensor.marks.map((mark, i) => <td key={i}><svg viewBox="0 0 20 20" role="img" aria-label={mark ? 'Yes' : 'No'}><path d={mark ? 'M3 11l5 5L17 4' : 'M4 4l12 12M16 4L4 16'} /></svg></td>)}
            </tr>)}</tbody>
          </table>
        </section>
        <section>
          <Sub>Detection Position</Sub>
          <SensorPositions />
        </section>
      </div>
      <Text><p>The device fits the three critical positions, and so detects the three critical angles. An error in any one of them counts as improper posture.</p></Text>
      <Sub>Workflow</Sub>
      <WorkFlow />
    </section>

    <section className="cape-band">
      <Heading>Product Design</Heading>
      <Sub>Concept</Sub>
      <Text><p>The product should be light and portable, and never add a burden for the user. The concept is a wearable you hardly notice.</p></Text>
      <ul className="cape-col cape-concept cells">{concepts.map((item) => <li className="frame" key={item.name}><Art name={item.icon} /><p>{item.name}<span>{item.text}</span></p></li>)}</ul>
      <Sub>Insight</Sub>
      <InsightPhoto />
      <Sub>Interaction</Sub>
      <Text><p>Data is transmitted from the sensors on the cape to the user&apos;s computer or phone. The software does the math and alerts the user only when needed.</p></Text>
      <InteractionSteps />
      <Sub>Prototype Testing</Sub>
      <PrototypeTest />
    </section>

    <section className="cape-band cape-band--dark">
      <Heading>Product</Heading>
      <Text><p>The starting point of the design lies in the exploration of the intrinsic connections of the five sensors.</p></Text>
      <div className="cape-col cape-sketches">
        {(['sketch-1', 'sketch-2a', 'sketch-2b', 'sketch-3a', 'sketch-3b', 'sketch-4'] as const).map((name, i) => <Art name={name} alt={`Structure sketch ${i + 1}`} key={name} />)}
        {(['sketch-5', 'sketch-6', 'sketch-7'] as const).map((name, i) => <Art name={name} alt={['Final line drawing, back view', 'Final line drawing, side view', 'Final drawing, fabric and structure'][i]} key={name} />)}
      </div>
      <div className="cape-gap" />
      <ProductFilm />
    </section>

    <section className="cape-band">
      <Heading>UI Design</Heading>
      <Text><p>The core of the UI design is a convenient pop-up window that alerts the user when they are sitting in an incorrect posture.</p></Text>
      <ReminderWindow />
      <PracticeRecord />
    </section>

    <section className="cape-band cape-outcome">
      <Heading>Outcome</Heading>
      <Art name="worn-white" alt="CAPE worn on the shoulders, seen from behind" className="cape-col cape-outcome__worn" />
      <div className="cape-col cape-halves cape-details"><Art name="detail-shoulder" alt="Shoulder sensor and knitted surface" /><Art name="detail-island" alt="Center island between the two wings" /></div>
      <Text><p>Users are free to choose whether or not to add a cape.</p></Text>
      <ol className="cape-col cape-days">{stories.map((text, i) => <li key={text}><Art name={`story-${i + 1}` as CapeAsset} alt="" /><p><span>{String(i + 1).padStart(2, '0')}</span>{text}</p></li>)}</ol>
    </section>

    <section className="cape-band cape-band--black cape-thanks">
      <div className="cape-col">
        <img src={media.capeend.imgImage121} alt="MUSE Design Awards 2025 silver winner certificate" loading="lazy" />
        <div><h2>Acknowledgements</h2><p>Credit to my best friend Henry Zhen, the best engineer in the world.</p></div>
      </div>
    </section>
  </div>
}
