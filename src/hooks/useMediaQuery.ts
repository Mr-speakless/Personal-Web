import { useSyncExternalStore } from 'react'

/** Phone layout breakpoint; keep in sync with src/styles/mobile.css. */
export const PHONE = '(max-width: 640px)'

/** Eros Trilogy keeps its portrait layout up to small tablets; keep in sync with ErosStory.css and Trilogy.css. */
export const PORTRAIT = '(max-width: 900px)'

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (notify) => { const list = window.matchMedia(query); list.addEventListener('change', notify); return () => list.removeEventListener('change', notify) },
    () => window.matchMedia(query).matches,
    () => false,
  )
}
