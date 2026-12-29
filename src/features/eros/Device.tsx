import { useRef, useState } from 'react'
import { PORTRAIT, useMediaQuery } from '../../hooks/useMediaQuery'
import { DEVICE, useDevice, type Phase } from './useDevice'

const dir = '/assets/eros/device'

const PHASES: Record<Phase, { name: string; code: string; servo: string; air: string }> = {
  loose: { name: 'Keep loose', code: 'constantLoose()', servo: 'Servo 180°', air: 'Pump off, valve shut' },
  loosen: { name: 'Loosen', code: 'loosen()', servo: 'Servo 0 → 180°', air: 'Valve open, air out' },
  tighten: { name: 'Tighten', code: 'tighten()', servo: 'Servo 180 → 0°', air: 'Pump on, air in' },
  tight: { name: 'Keep tight', code: 'constantTight()', servo: 'Servo 0°', air: 'Pump off, valve shut' },
}

/** Six servo.write() lines are written as one here; everything else follows the sketch. */
const CODE: Record<Phase | 'loop', string> = {
  loosen: `// Deflate; servo 0-180; 5 s; index 1
void loosen() {
  digitalWrite(airPumpPin[0], airPumpOFF);  // Stop inflating
  digitalWrite(airValvePin[0], airValveON); // Start deflating

  for (int pos = 0; pos <= 180; pos++) {    // Let the ropes out
    writeServos(pos);     // All six servos turn to pos degrees
    delay(5000 / 180);    // 5 seconds from 0 to 180 degrees
  }

  digitalWrite(airPumpPin[0], airPumpOFF);
  index = 1;              // The airbag has been released
  delay(2000);            // Cooling
}`,
  loose: `// Servo 180; no pumping, no deflating; 4 s
void constantLoose() {
  digitalWrite(airPumpPin[0], airPumpOFF);
  digitalWrite(airValvePin[0], airValveOFF);
  writeServos(180);
  delay(4000);
}`,
  tighten: `// Inflate; servo 180-0; 5 s; index 0
void tighten() {
  digitalWrite(airPumpPin[0], airPumpON);
  digitalWrite(airValvePin[0], airValveOFF);

  for (int pos = 180; pos >= 0; pos--) {    // Reel the ropes in
    writeServos(pos);     // All six servos turn to pos degrees
    delay(5000 / 180);    // 5 seconds from 180 to 0 degrees
  }

  digitalWrite(airPumpPin[0], airPumpOFF);  // Stop pumping
  index = 0;              // The airbag is tight again
}`,
  tight: `// Servo 0; no pumping, no deflating; normal state
void constantTight() {
  digitalWrite(airPumpPin[0], airPumpOFF);
  digitalWrite(airValvePin[0], airValveOFF);
  writeServos(0);
}`,
  loop: `void loop() {
  SichirayOrion.run();
  int devCount = SichirayOrion.getDeviceCount();

  if (millis() - lastPrintMs > 30) {
    for (int d = 0; d < devCount; d++) {
      if (SichirayOrion.getMuscleLevel(d) > 7000) {
        if (index == 1) constantLoose(); // Already released
        else loosen();
      } else {
        if (index == 1) tighten();       // Released: tighten it
        else constantTight();
      }
    }
    lastPrintMs = millis();
  }
}`,
}
const TABS: (Phase | 'loop')[] = ['loop', 'loosen', 'loose', 'tighten', 'tight']

/** Airbag outline around (0, 0): two rows of three lobes, pinched where the ropes cross. `p` 0 = loose, 1 = tight. */
function bagPath(p: number) {
  const x = 164 - 8 * p, y = 88 + 8 * p, b = 8 + 46 * p, side = 6 + 30 * p, pinch = 55
  return `M${-x} ${-y}Q${-(x + pinch) / 2} ${-y - b} ${-pinch} ${-y}Q0 ${-y - b} ${pinch} ${-y}Q${(x + pinch) / 2} ${-y - b} ${x} ${-y}`
    + `Q${x + side} ${-y / 2} ${x - 4 * p} 0Q${x + side} ${y / 2} ${x} ${y}`
    + `Q${(x + pinch) / 2} ${y + b} ${pinch} ${y}Q0 ${y + b} ${-pinch} ${y}Q${-(x + pinch) / 2} ${y + b} ${-x} ${y}`
    + `Q${-x - side} ${y / 2} ${-x + 4 * p} 0Q${-x - side} ${-y / 2} ${-x} ${-y}Z`
}

function Label({ x, y, tone, children, anchor }: { x: number; y: number; tone: string; children: string; anchor?: 'end' | 'middle' }) {
  return <text x={x} y={y} className={`is-${tone}`} textAnchor={anchor}>{children}</text>
}

function Hardware({ phase, angle, chewing }: { phase: Phase; angle: number; chewing: boolean }) {
  const p = 1 - angle / 180
  const slack = (1 - p) * 30
  const moving = phase === 'loosen' || phase === 'tighten'
  const wire = (tone: string, on: boolean) => `eros-wire is-${tone}${on ? ' is-on' : ''}`
  return <svg className="eros-hardware__drawing" viewBox="0 0 1200 660" role="img" aria-label="Wiring: a myoelectric sensor on the face sends its reading by radio to an Arduino, which switches the air pumps and turns six servos that reel in the ropes around the airbag">
    <defs><clipPath id="eros-bag"><path d={bagPath(p)} /></clipPath></defs>

    {/* Sensing */}
    <image href={`${dir}/face.webp`} x="24" y="24" width="200" height="212" />
    <path className={wire('sense', chewing)} d="M236 62H356" strokeDasharray="3 7" />
    <image href={`${dir}/nrf.webp`} x="366" y="38" width="86" height="48" />
    {[0, 1, 2, 3].map((i) => <path className={wire('sense', chewing)} d={`M${386 + i * 12} 88V214`} key={i} />)}
    <path className={wire('sense', false)} d="M232 262H292" />
    <image href={`${dir}/arduino.webp`} x="288" y="212" width="256" height="180" />
    <Label x={124} y={262} tone="sense" anchor="middle">Myoelectric sensor</Label>
    <Label x={464} y={68} tone="sense">NRF24 wireless module</Label>
    <Label x={226} y={286} tone="sense" anchor="end">Program input</Label>
    <Label x={556} y={232} tone="plain">Arduino Uno</Label>

    {/* Air */}
    <path className={wire('air', phase === 'tighten')} d="M331 390V486" /><path className={wire('air', phase === 'loosen')} d="M463 390V486" />
    <image href={`${dir}/breadboard.webp`} x="262" y="492" width="300" height="102" />
    <image href={`${dir}/mos.webp`} x="307" y="484" width="50" height="104" /><image href={`${dir}/mos.webp`} x="439" y="484" width="50" height="104" />
    <path className={wire('air', phase === 'tighten')} d="M331 588V630H584V462H616" /><path className={wire('air', phase === 'loosen')} d="M463 588V614H600V566H616" />
    <image href={`${dir}/pump.webp`} x="614" y="416" width="122" height="93" /><image href={`${dir}/pump.webp`} x="614" y="520" width="122" height="93" />
    <path className="eros-tube" d="M734 462H790M734 566H790M790 567V318Q790 300 808 296L822 293" />
    <path className={wire('air', moving)} d={phase === 'tighten' ? 'M734 462H790V318Q790 300 808 296L822 293' : 'M822 293L808 296Q790 300 790 318V566H734'} />
    <Label x={262} y={462} tone="air">Trigger switch modules</Label>
    <Label x={614} y={404} tone="air">Air pumps</Label>

    {/* Rope */}
    {[0, 1, 2, 3, 4, 5].map((i) => <path className={wire('rope', moving)} d={`M544 ${262 + i * 5}H${574 - i * 0}V${642 - i * 0}H${936 + i * 6}V576`} key={i} opacity={i ? 0.35 : 1} />)}
    <path className={wire('rope', moving)} d="M876 470V414M984 470V414M1040 470V440H1160V244M1052 470V452H1190V8H984V18M984 8H876V18M864 470V440H694V244" />
    <image href={`${dir}/board.webp`} x="830" y="470" width="240" height="108" />
    <path className="eros-wire is-rope" d="M1070 524H1150" /><Label x={1160} y={529} tone="rope">5V</Label>
    <Label x={1186} y={600} tone="rope" anchor="end">YwRobot servo board</Label>
    <g transform="translate(930 216)">
      <path className="eros-bag" d={bagPath(p)} />
      <image href={`${dir}/film.webp`} x="-200" y="-132" width="400" height="264" preserveAspectRatio="none" clipPath="url(#eros-bag)" />
      <g className="eros-rope">
        <path d={`M-54 -152Q${-54 - slack} -40 -54 0T-54 152`} /><path d={`M54 -152Q${54 - slack} -40 54 0T54 152`} /><path d={`M-196 0Q-80 ${-slack} 0 0T196 0`} />
      </g>
      {[[-54, 176, 0], [54, 176, 0], [-54, -176, 180], [54, -176, 180], [-220, 0, 90], [220, 0, -90]].map(([x, y, turn]) =>
        <image href={`${dir}/servo.webp`} x="-23" y="-25" width="46" height="50" transform={`translate(${x} ${y}) rotate(${turn})`} key={`${x} ${y}`} />)}
    </g>
    <Label x={1016} y={398} tone="rope">Servos &amp; spools</Label>
    <Label x={760} y={36} tone="rope" anchor="middle">Airbag &amp; rubber rope</Label>
  </svg>
}

/** The same wiring drawn for a portrait screen: sensing on top, air on the left, the airbag at the bottom. The boards in between are left out. */
function TallHardware({ phase, angle, chewing }: { phase: Phase; angle: number; chewing: boolean }) {
  const p = 1 - angle / 180
  const slack = (1 - p) * 30
  const moving = phase === 'loosen' || phase === 'tighten'
  const wire = (tone: string, on: boolean) => `eros-wire is-${tone}${on ? ' is-on' : ''}`
  return <svg className="eros-hardware__drawing" viewBox="0 0 350 416" role="img" aria-label="Wiring: a sensor on the face sends its reading by radio to an Arduino, which switches two air pumps and turns the servos that reel in the ropes around the airbag">
    <defs><clipPath id="eros-bag"><path d={bagPath(p)} /></clipPath></defs>
    <image href={`${dir}/face.webp`} x="0" y="0" width="100" height="106" />
    <path className={wire('sense', chewing)} d="M106 40H132M186 40H204" strokeDasharray="3 7" />
    <image href={`${dir}/nrf.webp`} x="134" y="25" width="50" height="28" />
    <image href={`${dir}/arduino.webp`} x="200" y="0" width="150" height="105" />
    <Label x={0} y={123} tone="sense">Muscle sensor</Label>
    <Label x={159} y={72} tone="sense" anchor="middle">Radio</Label>
    <Label x={350} y={123} tone="plain" anchor="end">Arduino Uno</Label>

    <path className={wire('air', phase === 'tighten')} d="M218 106V140H48V148" />
    <path className={wire('air', phase === 'loosen')} d="M210 106V133H4V235H12" />
    <image href={`${dir}/pump.webp`} x="10" y="146" width="74" height="56" /><image href={`${dir}/pump.webp`} x="10" y="208" width="74" height="56" />
    <path className="eros-tube" d="M83 174H97M83 236H97V174M97 236V252Q98 262 112 262" />
    <path className={wire('air', moving)} d={phase === 'tighten' ? 'M83 174H97V252Q98 262 112 262' : 'M112 262Q98 262 97 252V236H83'} />
    <Label x={10} y={281} tone="air">Air pumps</Label>

    <path className={wire('rope', moving)} d="M234 106V172M234 150H170V172M246 106V142H334V276" />
    <g transform="translate(202 292) scale(.6)">
      <path className="eros-bag" d={bagPath(p)} />
      <image href={`${dir}/film.webp`} x="-200" y="-132" width="400" height="264" preserveAspectRatio="none" clipPath="url(#eros-bag)" />
      <g className="eros-rope">
        <path d={`M-54 -152Q${-54 - slack} -40 -54 0T-54 152`} /><path d={`M54 -152Q${54 - slack} -40 54 0T54 152`} /><path d={`M-196 0Q-80 ${-slack} 0 0T196 0`} />
      </g>
      {[[-54, 176, 0], [54, 176, 0], [-54, -176, 180], [54, -176, 180], [-220, 0, 90], [220, 0, -90]].map(([x, y, turn]) =>
        <image href={`${dir}/servo.webp`} x="-23" y="-25" width="46" height="50" transform={`translate(${x} ${y}) rotate(${turn})`} key={`${x} ${y}`} />)}
    </g>
    <Label x={146} y={408} tone="rope" anchor="end">Airbag &amp; ropes</Label>
    <Label x={258} y={408} tone="rope">Servos</Label>
  </svg>
}

/** Muscle level over the last few seconds, with the sketch's threshold. */
function Signal({ levels }: { levels: number[] }) {
  const y = (level: number) => 72 - (level / DEVICE.maxLevel) * 72
  return <svg className="eros-signal" viewBox="0 0 228 72" preserveAspectRatio="none" aria-hidden="true">
    <path className="is-threshold" d={`M0 ${y(DEVICE.threshold)}H228`} />
    <path d={`M${levels.map((level, i) => `${((i / (levels.length - 1)) * 228).toFixed(1)} ${y(level).toFixed(1)}`).join('L')}`} />
  </svg>
}

function ChewButton({ chewing, onClick }: { chewing: boolean; onClick: () => void }) {
  return <button type="button" className="eros-chew" aria-pressed={chewing} onClick={onClick}>{chewing ? 'Stop chewing' : 'Chew'}</button>
}

const BOX = { loose: 0, loosen: 150, tighten: 302, tight: 452 }

function Flow({ phase, chewing }: { phase: Phase; chewing: boolean }) {
  const left = phase === 'loose' || phase === 'loosen'
  const line = (on: boolean) => on ? 'is-on' : undefined
  return <svg className="eros-flow" viewBox="0 0 586 470" role="img" aria-label="Program flow: if the muscle level is above 7000 the airbag is loosened and kept loose, otherwise it is tightened and kept tight">
    <g className="eros-flow__lines">
      <path className="is-on" d="M293 44V70" />
      <path className={line(left)} d="M213 118H142V166" /><path className={line(!left)} d="M373 118H444V166" />
      <path className={line(phase === 'loose')} d="M78 214H67V282" /><path className={line(phase === 'loosen')} d="M206 214H217V282" />
      <path className={line(phase === 'tighten')} d="M380 214H369V282" /><path className={line(phase === 'tight')} d="M508 214H519V282" />
      <path className="is-return" d="M67 420V450H519V420M217 420V450M369 420V450M293 450V466" />
    </g>
    <path className="eros-flow__node is-on" d="M225 0H381L361 44H205Z" /><text x="293" y="27">Muscle level</text>
    <path className="eros-flow__node is-on" d="M293 70L373 118L293 166L213 118Z" /><text x="293" y="123">&gt; 7000</text>
    <path className={`eros-flow__node ${left ? 'is-on' : ''}`} d="M142 166L206 214L142 262L78 214Z" /><text x="142" y="211">Released?</text><text x="142" y="227">index == 1</text>
    <path className={`eros-flow__node ${left ? '' : 'is-on'}`} d="M444 166L508 214L444 262L380 214Z" /><text x="444" y="211">Released?</text><text x="444" y="227">index == 1</text>
    <g className="eros-flow__answers"><text x="178" y="108">Yes</text><text x="408" y="108">No</text><text x="50" y="208">Yes</text><text x="232" y="208">No</text><text x="352" y="208">Yes</text><text x="534" y="208">No</text></g>
    {(Object.keys(BOX) as Phase[]).map((key) => <g className={`eros-flow__box ${phase === key ? 'is-on' : ''}`} transform={`translate(${BOX[key]} 282)`} key={key}>
      <rect width="134" height="138" /><text x="12" y="30" className="is-name">{PHASES[key].name}</text>
      <text x="12" y="74">{PHASES[key].servo}</text>{PHASES[key].air.split(', ').map((text, i) => <text x="12" y={94 + i * 20} key={text}>{text}</text>)}
    </g>)}
    <title>{chewing ? 'Chewing' : 'Not chewing'}</title>
  </svg>
}

const TALL_BOX = { loose: 0, loosen: 89, tighten: 178, tight: 267 }

/** Program flow for a portrait screen. What the servos and pumps do is written once, below, for the running state. */
function TallFlow({ phase }: { phase: Phase }) {
  const left = phase === 'loose' || phase === 'loosen'
  const line = (on: boolean) => on ? 'is-on' : undefined
  return <svg className="eros-flow is-tall" viewBox="0 0 350 344" role="img" aria-label="Program flow: if the muscle level is above 7000 the airbag is loosened and kept loose, otherwise it is tightened and kept tight">
    <g className="eros-flow__lines">
      <path className="is-on" d="M175 40V58" />
      <path className={line(left)} d="M107 98H86V146" /><path className={line(!left)} d="M243 98H264V146" />
      <path className={line(phase === 'loose')} d="M41 190V252" /><path className={line(phase === 'loosen')} d="M131 190V252" />
      <path className={line(phase === 'tighten')} d="M219 190V252" /><path className={line(phase === 'tight')} d="M309 190V252" />
      <path className="is-return" d="M41 310V332H309V310M130 310V332M219 310V332" />
    </g>
    <path className="eros-flow__node is-on" d="M112 0H254L238 40H96Z" /><text x="175" y="26">Muscle level</text>
    <path className="eros-flow__node is-on" d="M175 58L243 98L175 138L107 98Z" /><text x="175" y="103">&gt; 7000</text>
    <path className={`eros-flow__node ${left ? 'is-on' : ''}`} d="M86 146L160 190L86 234L12 190Z" /><text x="86" y="195">Released?</text>
    <path className={`eros-flow__node ${left ? '' : 'is-on'}`} d="M264 146L338 190L264 234L190 190Z" /><text x="264" y="195">Released?</text>
    <g className="eros-flow__answers"><text x="96" y="88">Yes</text><text x="254" y="88">No</text><text x="26" y="243">Yes</text><text x="146" y="243">No</text><text x="204" y="243">Yes</text><text x="324" y="243">No</text></g>
    {(Object.keys(TALL_BOX) as Phase[]).map((key) => <g className={`eros-flow__box ${phase === key ? 'is-on' : ''}`} transform={`translate(${TALL_BOX[key]} 252)`} key={key}>
      <rect width="83" height="58" />{PHASES[key].name.split(' ').map((word, i, all) => <text x="41.5" y={(all.length === 1 ? 34 : 25) + i * 19} key={word}>{word}</text>)}
    </g>)}
  </svg>
}

/** Hardware, program flow and code share one simulated device, so one press shows in all three. */
export function Device() {
  const area = useRef<HTMLDivElement>(null)
  const { device, toggle } = useDevice(area)
  const [picked, setPicked] = useState<Phase | 'loop' | null>(null)
  const { chewing, phase, angle, levels } = device
  const tall = useMediaQuery(PORTRAIT)
  const [open, setOpen] = useState(false)
  const shown = picked ?? phase
  return <div className="eros-col" ref={area}>
    <div className="story-sub"><h3>Hardware Frame</h3></div>
    <div className="eros-hardware">
      {tall ? <TallHardware phase={phase} angle={angle} chewing={chewing} /> : <Hardware phase={phase} angle={angle} chewing={chewing} />}
      <div className="eros-hardware__panel">
        <ChewButton chewing={chewing} onClick={toggle} />
        <Signal levels={levels} />
        <dl>
          <div><dt>Muscle level</dt><dd>{Math.round(levels[levels.length - 1] / 100) * 100}</dd></div>
          <div><dt>Servos</dt><dd>{Math.round(angle)}°</dd></div>
          <div><dt>Airbag</dt><dd>{PHASES[phase].name}</dd></div>
        </dl>
      </div>
    </div>
    <div className="eros-notes">
      <p className="is-sense">Data from the myoelectric sensor is received through an NRF24 wireless module.</p>
      <p className="is-air">The Arduino’s output, combined with a high-power MOS switching module, controls how two sets of air pumps pump air in and let it out.</p>
      <p className="is-rope">The YwRobot servo module supplies the voltage for the MG995 servos and controls their rotation. Each servo turns a 3D-printed spool of rope, which finally makes the airbag contract.</p>
    </div>

    <div className="story-sub"><h3>Program Flow</h3></div>
    <p className="eros-lead">The values of the sensor and the status of the airbag together give the device four states. It switches between them constantly during the interaction.</p>
    <div className="eros-halves eros-program">
      <div>
        {tall ? <><TallFlow phase={phase} /><p className="eros-program__state"><span>{PHASES[phase].servo}</span><span>{PHASES[phase].air}</span></p></> : <Flow phase={phase} chewing={chewing} />}
        <ChewButton chewing={chewing} onClick={toggle} />
      </div>
      {tall && <button type="button" className="eros-more" aria-expanded={open} onClick={() => setOpen(!open)}>Arduino code<span aria-hidden="true">{open ? '−' : '+'}</span></button>}
      {(!tall || open) && <div className="eros-code">
        <div className="eros-code__tabs">
          {TABS.map((tab) => <button type="button" aria-pressed={shown === tab} onClick={() => setPicked(picked === tab ? null : tab)} key={tab}>{tab === 'loop' ? 'loop()' : PHASES[tab].code}{tab === phase && <i aria-label="running" />}</button>)}
        </div>
        <pre><code>{CODE[shown].split('\n').map((line, i) => {
          const at = line.indexOf('//')
          return <span key={i}>{at < 0 ? line : <>{line.slice(0, at)}<em>{line.slice(at)}</em></>}{'\n'}</span>
        })}</code></pre>
        <p>Arduino code, shortened. The dot marks the function that is running.</p>
      </div>}
    </div>
  </div>
}
