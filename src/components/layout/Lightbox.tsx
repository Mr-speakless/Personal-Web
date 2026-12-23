import { useEffect, useRef, useState } from 'react'

/** Phones and touch screens only: desktop keeps its direct image links. */
const TOUCH = '(max-width: 640px), (pointer: coarse)'
/** Content images that can be enlarged (decorative images carry alt=""; `data-no-zoom` opts out). */
const ZOOMABLE = ['.project-cover__image', '.story-media', '.cape', '.eros'].map((scope) => `.project-page ${scope} img:not([alt=""]):not([data-no-zoom])`).join(',')

type Slide = { src: string; alt: string; href?: string }

/**
 * Full-screen image viewer: tap an image to open, swipe left/right between every image on the page,
 * tap again to zoom in and drag to pan. Closes with the button, Escape or the browser's Back.
 */
export function Lightbox() {
  const dialog = useRef<HTMLDialogElement>(null)
  const track = useRef<HTMLDivElement>(null)
  const start = useRef(0)
  const [slides, setSlides] = useState<Slide[]>([])
  const [index, setIndex] = useState(0)
  const [zoomed, setZoomed] = useState(false)

  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (!window.matchMedia(TOUCH).matches) return
      const image = (event.target as Element).closest?.(ZOOMABLE) as HTMLImageElement | null
      if (!image || image.closest('button')) return
      event.preventDefault()
      const all = [...document.querySelectorAll<HTMLImageElement>(ZOOMABLE)].filter((item) => !item.closest('button'))
      setSlides(all.map((item) => ({ src: item.currentSrc || item.src, alt: item.alt, href: item.closest('a')?.href })))
      start.current = all.indexOf(image)
      setIndex(start.current)
      setZoomed(false)
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  const open = slides.length > 0
  useEffect(() => {
    if (!open) return
    const node = dialog.current!
    node.showModal()
    // Focus the viewer itself so no button looks pre-selected.
    node.focus()
    track.current!.scrollTo({ left: start.current * track.current!.clientWidth, behavior: 'instant' })
    document.documentElement.classList.add('lightbox-open')
    history.pushState({ lightbox: true }, '')
    const close = () => setSlides([])
    window.addEventListener('popstate', close)
    return () => {
      window.removeEventListener('popstate', close)
      document.documentElement.classList.remove('lightbox-open')
      node.close()
    }
  }, [open])

  if (!open) return null
  const dismiss = () => history.back()
  const slide = slides[index]
  return <dialog ref={dialog} className="lightbox" tabIndex={-1} aria-label="Image viewer" onCancel={(event) => { event.preventDefault(); dismiss() }}>
    <div className="lightbox__bar">
      <span>{index + 1} / {slides.length}</span>
      {slide?.href && <a href={slide.href} target="_blank" rel="noreferrer">Open link {'↗\uFE0E'}</a>}
      <button type="button" onClick={dismiss}>Close</button>
    </div>
    <div ref={track} className={`lightbox__track ${zoomed ? 'lightbox__track--zoomed' : ''}`} onScroll={(event) => {
      const next = Math.round(event.currentTarget.scrollLeft / event.currentTarget.clientWidth)
      if (next !== index) { setIndex(next); setZoomed(false) }
    }}>
      {slides.map((item, i) => <div className={`lightbox__slide ${zoomed && i === index ? 'lightbox__slide--zoomed' : ''}`} key={i}>
        {Math.abs(i - index) <= 1 && <img src={item.src} alt={item.alt} onClick={(event) => {
          const frame = event.currentTarget.parentElement!
          const box = event.currentTarget.getBoundingClientRect()
          const at = { x: (event.clientX - box.left) / box.width, y: (event.clientY - box.top) / box.height }
          setZoomed(!zoomed)
          // Keep the tapped point in view once the enlarged image has been laid out.
          if (!zoomed) requestAnimationFrame(() => frame.scrollTo({ left: at.x * frame.scrollWidth - frame.clientWidth / 2, top: at.y * frame.scrollHeight - frame.clientHeight / 2, behavior: 'instant' }))
        }} />}
      </div>)}
    </div>
    <p className="lightbox__hint">{zoomed ? 'Drag to look around · tap to fit' : 'Swipe for more · tap to zoom'}</p>
  </dialog>
}
