import { useState } from 'react'
import { PHONE } from '../../hooks/useMediaQuery'
import { siteMap, type SiteNode } from '../../content/scriptyResearch'
import './scripty.css'

const hasChildren = (node: SiteNode) => !!node.children?.length

/** Paths of every expandable node down to `max` levels below the root (root = level 0). */
function collect(node: SiteNode, path: string, level: number, max: number, out: Set<string>) {
  if (!hasChildren(node) || level > max) return
  out.add(path)
  node.children!.forEach((child, i) => collect(child, `${path}.${i}`, level + 1, max, out))
}
const initiallyOpen = () => { const out = new Set<string>(); collect(siteMap, '0', 0, window.matchMedia(PHONE).matches ? 2 : 3, out); return out }

function Branch({ node, path, open, toggle }: { node: SiteNode; path: string; open: Set<string>; toggle: (path: string) => void }) {
  const expandable = hasChildren(node)
  const isOpen = open.has(path)
  return <li className={`sitemap__item ${node.kind ? `sitemap__item--${node.kind}` : ''}`}>
    {expandable && node.kind !== 'group'
      ? <button type="button" className="sitemap__node" aria-expanded={isOpen} onClick={() => toggle(path)}>{node.label}<i aria-hidden="true">{isOpen ? '−' : '+'}</i></button>
      : <span className="sitemap__node">{node.label}</span>}
    {expandable && (isOpen || node.kind === 'group') && <ul>{node.children!.map((child, i) => <Branch key={i} node={child} path={`${path}.${i}`} open={open} toggle={toggle} />)}</ul>}
  </li>
}

/** Top-down sitemap: root on top, bracket + arrow connectors to each level below. Click a node to fold or unfold it. */
export function SiteMap() {
  const [open, setOpen] = useState(initiallyOpen)
  const toggle = (path: string) => setOpen((current) => { const next = new Set(current); if (!next.delete(path)) next.add(path); return next })
  return <div className="sitemap frame">
    <div className="sitemap__root"><span className="sitemap__node">{siteMap.label}</span></div>
    <ul className="sitemap__top">{siteMap.children!.map((child, i) => <Branch key={i} node={child} path={`0.${i}`} open={open} toggle={toggle} />)}</ul>
  </div>
}
