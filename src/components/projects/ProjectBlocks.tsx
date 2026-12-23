import { useEffect, useRef, useState } from 'react'
import { JourneyMap } from '../../features/scripty/JourneyMap'
import { Fresco } from '../../features/stjornur/Fresco'
import { SiteMap } from '../../features/scripty/SiteMap'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import type { Block, FlipCard, MediaItem, RichText } from '../../content/projects'

function Text({ text }: { text: RichText }) {
  if (typeof text === 'string') return <p>{text}</p>
  return <p>{text.before}<a href={text.href} target="_blank" rel="noreferrer">{text.label}</a>{text.after}</p>
}

/** Click / Enter / Space flips the card; the hidden face is removed from the accessibility tree. */
function FlipCardView({ card }: { card: FlipCard }) {
  const [flipped, setFlipped] = useState(false)
  return <button type="button" className={`flip-card ${flipped ? 'flip-card--flipped' : ''}`} aria-pressed={flipped} onClick={() => setFlipped((value) => !value)}>
    <span className="flip-card__inner">
      <span className="flip-card__face flip-card__front frame" aria-hidden={flipped}>
        {card.mark && <span className="flip-card__mark">{card.mark}</span>}
        {card.title && <span className="flip-card__title">{card.logo && <img src={card.logo} alt="" />}{card.title}</span>}
        <span className="flip-card__headline">{card.front}</span>
      </span>
      <span className="flip-card__face flip-card__back frame" aria-hidden={!flipped}>
        {card.back.map((line, i) => <span className="flip-card__line" key={i}>{line.text}</span>)}
      </span>
    </span>
  </button>
}

/**
 * Silent looping screen recording. Plays only while on screen; with prefers-reduced-motion it stays
 * paused and shows controls. Without `src` it renders the poster image as a placeholder.
 */
function LoopVideo({ src, poster, ratio, title }: { src?: string; poster: string; ratio: number; title: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Touch screens get native controls so the small recording can be opened full screen.
  const touch = useMediaQuery('(pointer: coarse)')
  useEffect(() => {
    const video = ref.current
    if (!video || reduced) return
    const observer = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) void video.play().catch(() => {}); else video.pause() }, { threshold: 0.25 })
    observer.observe(video)
    return () => observer.disconnect()
  }, [reduced, src])
  return <div className="story-media story-loop" style={{ aspectRatio: `${ratio}` }}>
    {src
      ? <video ref={ref} src={src} poster={poster} title={title} aria-label={title} muted loop playsInline preload="metadata" controls={reduced || touch} />
      : <img src={poster} alt={title} loading="lazy" />}
  </div>
}

/** Cropped image box: the Figma frame ratio drives the box, the image covers it. */
export function Media({ item, alt, style }: { item: MediaItem; alt: string; style?: React.CSSProperties }) {
  const box = <span className="media-box" style={{ aspectRatio: `${item.ratio}`, borderRadius: item.radius, background: item.bg, ...style }}>
    <img src={item.src} alt={item.alt ?? alt} loading="lazy" style={item.fit ? { objectFit: item.fit } : undefined} />
  </span>
  return item.href ? <a className="media-link" href={item.href} target="_blank" rel="noreferrer" style={style}>{box}</a> : box
}

/** Renders a detail page's Figma-ordered content blocks (see `Block` in content/projects.ts). */
export function ProjectBlocks({ blocks, projectTitle }: { blocks: Block[]; projectTitle: string }) {
  return <>{blocks.map((block, index) => {
    const key = `${block.kind}-${index}`
    switch (block.kind) {
      case 'heading':
        return <div className="story-heading" key={key}><h2>{block.text}</h2></div>
      case 'paragraphs':
        return <div className="story-paragraphs" key={key}><div>{block.text.map((text, i) => <Text text={text} key={i} />)}</div></div>
      case 'note':
        return <div className="story-note" key={key}><p>{block.text}</p></div>
      case 'video':
        return <div className="story-media story-video" key={key}>
          <iframe src={`https://www.youtube-nocookie.com/embed/${block.id}${block.start ? `?start=${block.start}` : ''}`} title={block.title} loading="lazy" allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
        </div>
      case 'sub':
        return <div className="story-sub" key={key}><h3>{block.text}</h3></div>
      case 'flip':
        return <div className={`story-media flip-row ${block.variant === 'strip' ? 'flip-row--strip' : ''}`} key={key} style={{ ['--flip-height' as string]: `${block.minHeight ?? 400}px` }}>{block.cards.map((card, i) => <FlipCardView card={card} key={i} />)}</div>
      case 'journey':
        return <div className="story-media" key={key}><JourneyMap /></div>
      case 'sitemap':
        return <div className="story-media" key={key}><SiteMap /></div>
      case 'fresco':
        return <Fresco key={key} />
      case 'loop':
        return <LoopVideo key={key} src={block.src} poster={block.poster} ratio={block.ratio} title={block.title} />
      case 'embed':
        return <div className="story-media story-video" key={key} style={{ aspectRatio: `${block.ratio}` }}>
          <iframe src={block.src} title={block.title} loading="lazy" allowFullScreen />
        </div>
      case 'media':
        return <div className="story-media story-row" key={key} style={{ paddingTop: block.topGap }}>
          {block.items.map((item, i) => <Media item={item} alt={`${projectTitle} visual ${index + 1}.${i + 1}`} key={i} />)}
        </div>
      case 'columns':
        return <div className={`story-media story-columns ${block.justify === 'center' ? 'story-columns--center' : ''}`} key={key} style={{ gap: block.gap ?? 28 }}>
          {block.columns.map((column, c) => <div className="story-column" key={c} style={{ gap: block.rowGap ?? 28, flex: block.widths ? `0 1 ${block.widths[c] * 100}%` : '1 1 0' }}>
            {column.map((item, i) => <Media item={item} alt={`${projectTitle} visual ${index + 1}.${c + 1}.${i + 1}`} key={i} />)}
          </div>)}
        </div>
    }
  })}</>
}
