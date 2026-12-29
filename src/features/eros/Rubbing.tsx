import { useRef } from 'react'
import { useDrift } from '../../hooks/useDrift'
import { PORTRAIT, useMediaQuery } from '../../hooks/useMediaQuery'
import { gumLines } from './gumLines'
import { GumLine } from './GumWall'

const dir = '/assets/eros/gum'

function Steps({ copy }: { copy?: boolean }) {
  const image = (file: string, alt: string, className?: string) => <img className={className} src={`${dir}/${file}.webp`} alt={copy ? '' : alt} draggable={false} data-no-zoom loading="lazy" />
  return <ol className="eros-rubbing" aria-hidden={copy}>
    <li><div>{image('mouth', 'Gum in an open mouth', 'is-mouth')}</div>Chewing</li>
    <li><div>{image('lump', 'A lump of chewed gum', 'is-lump')}</div>3D</li>
    <li className="is-wide"><div>{image('print-04', 'Print of the chewed gum')}</div>2D</li>
    <li className="is-wide"><div><GumLine lines={gumLines[3]} /></div>1D</li>
  </ol>
}

/** From the mouth to a line. Four columns on desktop; on phones a strip that drifts sideways like the film above it. */
export function Rubbing() {
  return useMediaQuery(PORTRAIT) ? <Strip /> : <Steps />
}

function Strip() {
  const track = useRef<HTMLDivElement>(null)
  useDrift(track)
  return <div className="eros-rubbing-strip"><div ref={track}><Steps /><Steps copy /></div></div>
}
