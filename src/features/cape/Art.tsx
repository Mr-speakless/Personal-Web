import type { CSSProperties } from 'react'
import { capeAssets, type CapeAsset } from '../../content/capeAssets'

/** Artwork from the asset map. An empty `alt` marks decoration (and keeps it out of the image viewer). */
export function Art({ name, alt = '', className, style }: { name: CapeAsset; alt?: string; className?: string; style?: CSSProperties }) {
  const asset = capeAssets[name]
  return <img className={className} style={style} src={asset.src} width={asset.width} height={asset.height} alt={alt} loading="lazy" />
}
