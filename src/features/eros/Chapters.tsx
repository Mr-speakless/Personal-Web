import { useState, type KeyboardEvent } from 'react'
import { swipe } from '../../hooks/swipe'

/** `stills`: [file, index of the paragraph it belongs to, description]. */
const CHAPTERS: { name: string; text: string[]; stills: [string, number, string][] }[] = [
  {
    name: 'The Birth',
    text: [
      'In the birth stage, a new Eros is birthed by two experimenters who symbolize the social landscape.',
      'A huge airbag symbolizing Eros is bound and restrained above the aluminum bracket.',
      'We interviewed laborers of different working ages and represented their repressed Eros figuratively through airbags of different gas capacities.',
    ],
    stills: [
      ['1-1', 0, 'Two people in protective suits stand at the metal frame, facing the projection'],
      ['1-3', 0, 'Smoke pours from factory chimneys'],
      ['1-2', 1, 'Two people in protective suits bind the airbag with rope'],
      ['1-4', 1, 'The bound airbag on its aluminum frame below the projected mouth'],
      ['1-5', 2, 'Two protective suits and a sheet of small airbags on black'],
    ],
  },
  {
    name: 'The Confront',
    text: [
      'In the confrontation phase, the airbag fights fiercely against the ropes that bind it. Meanwhile I try to soothe the tense airbag through oral activities.',
      'I picked up the myoelectric sensor and mounted it to my face, constantly chewing the unwrapped gum.',
      'I tried to get the rope to relax and unlock the suppressed airbag.',
      'But when I stop chewing, the airbag goes right back to being even tighter.',
    ],
    stills: [
      ['2-1', 0, 'The artist watches the airbag strain against its ropes'],
      ['2-2', 1, 'The artist holds the sensor to one cheek'],
      ['2-3', 2, 'A hand pulls at a rope around the airbag'],
      ['2-4', 3, 'The airbag, tightly bound'],
    ],
  },
  {
    name: 'Expire',
    text: [
      'During the expire phase, the huge airbag and the rope reach the end of their confrontation. The airbag ruptures and bursts, and smoke disperses from it.',
      'The repressed Eros ruptures at the end of the confrontation, and with it the power of Eros disappears. The Eros dies out completely; the individual is completely crushed by the system.',
      'But then a new Eros will be born again, and it will go through the cycle again.',
    ],
    stills: [
      ['3-1', 0, 'Smoke rises from the collapsed airbag below the projection'],
      ['3-2', 1, 'Smoke drifts above the ruptured airbag'],
      ['3-3', 2, 'Gloved hands roll out a fresh airbag'],
    ],
  },
]
const src = (file: string) => `/assets/eros/chapters/${file}.webp`

/** One chapter per page. After Expire the pages return to The Birth, as the story does. */
export function Chapters() {
  const [page, setPage] = useState({ chapter: 0, still: 0, back: false })
  const { name, text, stills } = CHAPTERS[page.chapter]
  const turn = (by: number) => setPage(({ chapter }) => ({ chapter: (chapter + by + 3) % 3, still: 0, back: by < 0 }))
  const open = (chapter: number) => { if (chapter !== page.chapter) setPage({ chapter, still: 0, back: chapter < page.chapter }) }
  const show = (still: number) => setPage((now) => ({ ...now, still }))
  const paragraph = stills[page.still][1]
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'ArrowRight') turn(1)
    if (event.key === 'ArrowLeft') turn(-1)
  }
  /** A swipe goes picture by picture and runs on into the next or previous chapter. */
  const step = (by: 1 | -1) => setPage(({ chapter, still }) => {
    if (CHAPTERS[chapter].stills[still + by]) return { chapter, still: still + by, back: by < 0 }
    const to = (chapter + by + 3) % 3
    return { chapter: to, still: by > 0 ? 0 : CHAPTERS[to].stills.length - 1, back: by < 0 }
  })
  return <section className="eros-chapters" aria-label="Chapters" onKeyDown={onKeyDown}>
    <div className="eros-chapters__bar">
      <div className="eros-switch cells" role="group" aria-label="Chapter">
        {CHAPTERS.map((chapter, i) => <button type="button" className="frame" aria-pressed={i === page.chapter} onClick={() => open(i)} key={chapter.name}>{i + 1} {chapter.name}</button>)}
      </div>
      <div className="eros-chapters__turn cells">
        <button type="button" className="frame" aria-label="Previous chapter" onClick={() => turn(-1)}>←</button>
        <button type="button" className="frame" aria-label="Next chapter" onClick={() => turn(1)}>→</button>
      </div>
    </div>
    <div className={`eros-chapters__page ${page.back ? 'is-back' : ''}`} {...swipe(step)} key={page.chapter}>
      <div className="eros-chapters__text">
        <h3><span>Chapter {page.chapter + 1}</span>{name}</h3>
        {text.map((line, i) => <button type="button" aria-pressed={i === paragraph} onClick={() => show(stills.findIndex((still) => still[1] === i))} key={line}>{line}</button>)}
      </div>
      <div className="eros-chapters__film">
        <div className="eros-chapters__still">
          {stills.map(([file, , alt], i) => <img className={i === page.still ? 'is-on' : ''} src={src(file)} alt={i === page.still ? alt : ''} data-no-zoom loading="lazy" key={file} />)}
        </div>
        <div className="eros-chapters__thumbs">
          {stills.map(([file, , alt], i) => <button type="button" aria-label={alt} aria-pressed={i === page.still} onClick={() => show(i)} key={file}><img src={src(file)} alt="" loading="lazy" /></button>)}
        </div>
      </div>
    </div>
  </section>
}
