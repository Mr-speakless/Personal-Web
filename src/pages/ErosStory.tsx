import { Media } from '../components/projects/ProjectBlocks'
import { media } from '../content/media'
import { Chapters } from '../features/eros/Chapters'
import { Device } from '../features/eros/Device'
import { gumLines } from '../features/eros/gumLines'
import { GumLine, GumWall } from '../features/eros/GumWall'
import { Trilogy } from '../features/eros/Trilogy'
import './ErosStory.css'

const e = media.eros
const r = (w: number, h: number) => w / h
const four3 = { ratio: r(4, 3) }
const dir = '/assets/eros'

const film = Array.from({ length: 12 }, (_, i) => `${dir}/film/${String(i + 1).padStart(2, '0')}.webp`)
/** [width / height, description] of each storyboard panel. */
const storyboard: [number, string][] = [
  [422 / 291, 'Hands bind the airbag to the table'], [305 / 455, 'The sensor is switched on and mounted to the face'], [420 / 389, 'Chewing gum and blowing a bubble'],
  [307 / 288, 'The airbag loosens'], [420 / 239, 'The mouth stops moving'], [305 / 179, 'The airbag swells against the ropes'],
  [793 / 237, 'The airbag bursts at both ends'], [312 / 325, 'Hands roll up the torn airbag'], [410 / 322, 'Hands lay down a new airbag'],
]
const sketches = [['constrain', 'Constrain'], ['inflate', 'Inflate'], ['compress', 'Compress'], ['bound', 'Maybe an airbag?'], ['ropes', 'Ropes to create pressure']]
const making: [number, string][] = [
  [4 / 3, 'Laptop, Arduino, servos and pumps laid out on a workbench'], [3 / 4, 'Six servos, driver boards and air pumps wired together'], [1170 / 738, 'First test: a pump inflates a small balloon'],
  [4 / 3, 'Fixing a rope under the aluminum frame outdoors'], [3 / 4, 'Holding the airbag at night'], [4 / 3, 'Wiring the electronics under the table at night'],
]

function OralTile({ name, file, tall }: { name: string; file: string; tall?: boolean }) {
  return <figure className={tall ? 'is-tall' : undefined}><img src={`${dir}/oral/${file}.webp`} alt="" loading="lazy" /><figcaption>{name}</figcaption></figure>
}

/**
 * Eros Trilogy body. The film and exhibition photos follow Figma 80:8779. From "Inspiration & Research" on, the page is
 * a web layout of portfolio boards 4 to 8 (see docs/design-map.md).
 */
export function ErosStory() {
  return <div className="eros">
    {/* Figma annotation on 133:7420: YouTube gqkByELFMBA */}
    <div className="story-media story-video"><iframe src="https://www.youtube-nocookie.com/embed/gqkByELFMBA" title="Eros Trilogy film" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>

    {/* 139:8795 photo gallery */}
    <div className="story-media story-row" style={{ paddingTop: 28 }}><Media item={{ src: e.imgZhanReaction2, ratio: r(1200, 740.4) }} alt="Eros Trilogy performance" /></div>
    <div className="story-media story-columns">
      <div className="story-column"><Media item={{ src: e.imgImg89341, ...four3 }} alt="Airbag installation, photo 1" /><Media item={{ src: e.imgImg895021, ...four3 }} alt="Airbag installation, photo 2" /></div>
      <div className="story-column">
        <Media item={{ src: e.imgImg88901, ...four3 }} alt="Airbag installation, photo 3" />
        <div className="eros__portraits"><Media item={{ src: e.imgImg88511, ratio: r(1179, 2018) }} alt="Airbag installation, photo 4" style={{ width: '43.2%' }} /><Media item={{ src: e.imgImg89101, ratio: r(2165, 3024) }} alt="Airbag installation, photo 5" style={{ width: '53%' }} /></div>
      </div>
    </div>
    <div className="story-media story-columns">
      <div className="story-column">{[e.imgImg89081, e.imgImg89041, e.imgImg89001, e.imgImg89061, e.imgImg89021, e.imgImg88971].map((src, i) => <Media item={{ src, ...four3 }} alt={`Installation detail ${i + 1}`} key={src} />)}</div>
      <div className="story-column">{[e.imgImg89071, e.imgImg89031, e.imgImg88981, e.imgImg89051, e.imgImg89011].map((src, i) => <Media item={{ src, ...four3 }} alt={`Installation detail ${i + 7}`} key={src} />)}<Media item={{ src: e.imgImg89112, ratio: r(3397, 2548) }} alt="Installation detail 12" /></div>
    </div>

    <div className="story-heading"><h2>Inspiration &amp; Research</h2></div>
    <div className="eros-col">
      <div className="story-sub"><h3>Smoking</h3></div>
      <div className="eros-lead">
        <p>As more and more people around me started to smoke, it sparked my curiosity. So I started to record, with a camera, the moments when various people smoked and their state of being.</p>
        <p>The purpose of this observational research was to find out what state people are in when they smoke. Over time, I realized that smoking is often a way to relax under stress. At the same time, people don’t just smoke when they are stressed; they also chew gum or bite their nails.</p>
      </div>
      <div className="eros-strip eros-smoke">
        {[[952 / 560, 'Close-up of a man lighting a cigarette'], [592 / 576, 'A cigarette held near the ground'], [424 / 792, 'A man smoking with his eyes closed']].map(([ratio, alt], i) => <img style={{ flexGrow: ratio as number, aspectRatio: `${ratio}` }} src={`${dir}/research/smoke-${i + 1}.webp`} alt={alt as string} loading="lazy" key={alt} />)}
      </div>

      <div className="story-sub"><h3>Herbert Marcuse’s Theory &amp; the Oral Stage</h3></div>
      <div className="eros-theory">
        <figure><img src={`${dir}/research/production.webp`} alt="Collage: workers on an industrial production line" loading="lazy" /><figcaption>Industrial production lines are depressing for people.</figcaption></figure>
        <p>According to Marcuse, in modern society “the acceleration of progress seems to be associated with the intensification of unfreedom. Throughout the world of industrial civilization, the domination of man over man is increasing in both size and efficiency.” In this way, he makes a profound critique of modern civilization, which he considers a society that represses Eros. This stems from Freud’s idea that modern civilization represses Eros.</p>
      </div>
      <div className="eros-halves eros-oral-stage">
        <figure><div><img className="is-figure" src={`${dir}/research/freud.webp`} alt="Sigmund Freud" loading="lazy" /></div><figcaption>For infants, the mouth is the first tool they rely on to perceive the world. Babies absorb breast milk through sucking and also express their affection through their mouths.</figcaption></figure>
        <figure><div><img className="is-figure" src={`${dir}/research/smoker.webp`} alt="A man smoking" loading="lazy" /><img className="is-baby" src={`${dir}/research/baby.webp`} alt="A nursing baby" loading="lazy" /></div><figcaption>Cigarettes are designed to look like nipples, so that people get the same feeling as babies when they smoke.</figcaption></figure>
      </div>
      <div className="eros-corollary"><span>Corollary</span><p>People conciliate their repressed Eros through oral activity.</p></div>
    </div>

    <div className="eros-band">
      <div className="story-heading"><h2>Experiment</h2></div>
      <div className="eros-col">
        <div className="story-sub"><h3>Oral Activities</h3></div>
        <p className="eros-lead">Human oral activities can be grouped into four movements: suck, blow, bite and chew. These four movements are then converted into two abstract kinetic expressions: the turbulence of air, and grinding and smashing. Chewing gum holds both.</p>
        <div className="eros-tree">
          <div className="eros-tree__pairs">
            <div className="eros-tree__pair"><OralTile name="Suck" file="suck" tall /><OralTile name="Blow" file="blow" tall /><i /><OralTile name="Turbulence of air" file="air" /></div>
            <div className="eros-tree__pair"><OralTile name="Bite" file="bite" tall /><OralTile name="Chew" file="chew" tall /><i /><OralTile name="Grind and smash" file="grind" /></div>
          </div>
          <i className="eros-tree__join" />
          <figure className="eros-tree__gum"><img src={`${dir}/oral/bubble.webp`} alt="A boy blows a bubble of gum until it bursts over his face" loading="lazy" /><figcaption>Chewing gum</figcaption></figure>
        </div>
      </div>
    </div>

    <div className="eros-col">
      <div className="story-sub"><h3>Video Practice</h3></div>
      {/* Figma annotation on 133:7823: YouTube 3lSUb1UaHg4 */}
      <div className="story-video"><iframe src="https://www.youtube-nocookie.com/embed/3lSUb1UaHg4" title="Eros Trilogy: experimental film" loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen /></div>
    </div>
    <div className="eros-film" role="img" aria-label="Twelve film stills: gum is unwrapped, chewed, stretched and blown into a bubble">
      <div>{[...film, ...film].map((src, i) => <img src={src} alt="" loading="lazy" key={i} />)}</div>
    </div>

    <div className="eros-col">
      <div className="story-sub"><h3>Reverse Topography</h3></div>
      <p className="eros-lead">Through reverse topography, gum that has been chewed in the mouth is converted into randomized shapes. The shapes are then further refined into lines. This is a process of downscaling: 3D, 2D, 1D.</p>
      <ol className="eros-topography">
        <li><div><img className="is-mouth" src={`${dir}/gum/mouth.webp`} alt="Gum in an open mouth" loading="lazy" /></div>Chewing</li>
        <li><div><img className="is-lump" src={`${dir}/gum/lump.webp`} alt="A lump of chewed gum" loading="lazy" /></div>3D</li>
        <li><div><img src={`${dir}/gum/print-04.webp`} alt="Print of the chewed gum" loading="lazy" /></div>2D</li>
        <li><div><GumLine lines={gumLines[3]} /></div>1D</li>
      </ol>

      <div className="story-sub"><h3>Visual Practice</h3></div>
      <div className="eros-halves eros-wrappers">
        <p className="eros-lead">Through the study of gum wrappers and chewing gum, we summarized the graphics of chewing gum at different stages and in different emotional states. Different lines and patterns were then drawn from the folds left white in the prints.</p>
        <img src={`${dir}/gum/wrappers.webp`} alt="Twelve gum wrappers, from flat to crumpled" loading="lazy" />
      </div>
      <GumWall />
    </div>

    <div className="story-heading eros-next"><h2>Concept</h2></div>
    <div className="eros-col">
      <div className="story-sub"><h3>Metaphor</h3></div>
      <div className="eros-metaphor">
        <figure>
          <div><div className="is-paper"><img className="is-profile" src={`${dir}/concept/profile.webp`} alt="A bubble of chewing gum" loading="lazy" /></div><div><img src={`${dir}/concept/airbag.webp`} alt="The inflated airbag" loading="lazy" /></div></div>
          <figcaption>The airbag has the same structure and form as a bubble of chewing gum.</figcaption>
        </figure>
        <figure>
          <div><div className="is-paper"><GumLine lines={gumLines[6]} /></div><div className="is-paper"><img className="is-bound" src={`${dir}/gum/bound.webp`} alt="Airbag bound by ropes" loading="lazy" /></div></div>
          <figcaption>By refining the lines, an airbag bound by ropes is reconstructed.</figcaption>
        </figure>
      </div>
      <div className="eros-orb">
        <img src={`${dir}/concept/orb.webp`} alt="" loading="lazy" />
        <div><p>The oral cavity becomes the medium through which we convey our lust for love.</p><p>All the repressed lust for love is firmly wrapped in bubbles of chewing gum, through the movement of our mouths.</p></div>
      </div>
    </div>

    <Trilogy />

    <div className="eros-band">
      <div className="eros-col">
        <div className="story-sub"><h3>Storyboard</h3></div>
        {[[0, 5], [5, 9]].map(([from, to]) => <ol className="eros-strip eros-board" start={from + 1} key={from}>
          {storyboard.slice(from, to).map(([ratio, alt], i) => <li style={{ flexGrow: ratio }} key={alt}><img style={{ aspectRatio: `${ratio}` }} src={`${dir}/storyboard/${from + i + 1}.webp`} alt={alt} loading="lazy" /><span aria-hidden="true">{from + i + 1}</span></li>)}
        </ol>)}
      </div>

      <div className="story-heading eros-next"><h2>Design Process</h2></div>
      <div className="eros-col">
        <div className="story-sub"><h3>Sketch Brainstorm</h3></div>
        <div className="eros-sketch">
          <div>
            <p className="eros-lead">How to express “repressed Eros”?</p>
            <ul>{sketches.map(([file, name]) => <li key={file}><div><img src={`${dir}/sketch/${file}.webp`} alt="" loading="lazy" /></div>{name}</li>)}</ul>
          </div>
          <figure><img src={`${dir}/sketch/device.webp`} alt="Sketch of the table: an airbag bound on a metal frame, servos that tighten and loosen the ropes, air pumps, and a sensor on the face" loading="lazy" /></figure>
        </div>
      </div>
      <Device />
      <div className="eros-col">
        <div className="story-sub"><h3>Making</h3></div>
        <div className="eros-making">{[[0, 3], [3, 6]].map(([from, to]) => <div className="eros-strip" key={from}>
          {making.slice(from, to).map(([ratio, alt], i) => <img style={{ flexGrow: ratio, aspectRatio: `${ratio}` }} src={`${dir}/making/${from + i + 1}.webp`} alt={alt} loading="lazy" key={alt} />)}
        </div>)}</div>
      </div>
    </div>

    <div className="story-heading eros-next"><h2>Three Chapters</h2></div>
    <Chapters />
    <div className="story-note eros-vision"><p>I want the viewer to realize the repression of our Eros by the industrial landscape. Behind this seemingly effective form of relief, there may be contradictions and reincarnations.</p></div>
  </div>
}
