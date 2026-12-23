import { useEffect, useState } from 'react'
import { Navigation } from './Navigation'
import { PHONE, useMediaQuery } from '../../hooks/useMediaQuery'

/**
 * Site navigation: sticky at the top on desktop. On phones it is a single slim bar docked at the bottom that slides away while reading
 * (scrolling down) and returns as soon as the reader scrolls up, so it never covers content.
 */
export function SiteHeader() {
  const phone = useMediaQuery(PHONE)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (!phone) return
    let last = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (Math.abs(y - last) < 8) return
      setHidden(y > last && y > 80)
      last = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [phone])
  return <header className={`site-header ${phone && hidden ? 'site-header--hidden' : ''}`} onFocus={() => setHidden(false)}><Navigation /></header>
}
