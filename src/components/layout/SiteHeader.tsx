import { useEffect, useRef, useState } from 'react'
import { Navigation } from './Navigation'
import { PHONE, useMediaQuery } from '../../hooks/useMediaQuery'

/**
 * Site navigation: sticky at the top on desktop. On phones it is a single slim bar docked at the bottom that slides away while reading
 * (scrolling down) and returns as soon as the reader scrolls up, so it never covers content.
 * The phone home page differs: the bar opens at the top of the page, and once that one has
 * scrolled away a second bar docks at the bottom and stays there.
 */
export function SiteHeader({ home = false }: { home?: boolean }) {
  const phone = useMediaQuery(PHONE)
  const [hidden, setHidden] = useState(false)
  const top = useRef<HTMLElement>(null)
  const [pastTop, setPastTop] = useState(false)
  useEffect(() => {
    const element = top.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setPastTop(!entry.isIntersecting))
    observer.observe(element)
    return () => observer.disconnect()
  }, [phone, home])
  useEffect(() => {
    if (!phone || home) return
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setHidden(y > last && y > 80)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [phone, home])
  if (phone && home) return <>
    <header ref={top} className="site-header site-header--top"><Navigation /></header>
    <header className={`site-header ${pastTop ? '' : 'site-header--hidden'}`} inert={!pastTop}><Navigation /></header>
  </>
  return <header className={`site-header ${phone && hidden ? 'site-header--hidden' : ''}`} onFocus={() => setHidden(false)}><Navigation /></header>
}
