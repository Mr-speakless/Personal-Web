import { useState } from 'react'
import { siteMap, type SiteNode } from '../../content/scriptyResearch'
import './scripty.css'

const hasChildren = (node: SiteNode) => !!node.children?.length

/** Paths of every node that has children, up to `depth` levels below the root (root = depth 0). */
function collect(node: SiteNode, path: string, depth: number, max: number, out: Set<string>) {
  if (!hasChildren(node) || depth > max) return
  out.add(path)
  node.children!.forEach((child, i) => collect(child, `${path}.${i}`, depth + 1, max, out))
}
const paths = (max: number) => { const out = new Set<string>(); collect(siteMap, '0', 0, max, out); return out }

function Branch({ node, path, depth, open, toggle }: { node: SiteNode; path: string; depth: number; open: Set<string>; toggle: (path: string) => void }) {
  const expandable = hasChildren(node)
  const isOpen = open.has(path)
  const label = <span className="sitemap__label">{node.label}{expandable && <i aria-hidden="true">{isOpen ? '−' : '+'}</i>}</span>
  return <li className={`sitemap__item sitemap__item--d${Math.min(depth, 3)} ${node.kind ? `sitemap__item--${node.kind}` : ''}`}>
    {node.kind === 'group'
      ? <span className="sitemap__group">{node.label}</span>
      : expandable
        ? <button type="button" className="sitemap__node" aria-expanded={isOpen} onClick={() => toggle(path)}>{label}</button>
        : <span className="sitemap__node sitemap__node--leaf">{label}</span>}
    {expandable && (isOpen || node.kind === 'group') && <ul>{node.children!.map((child, i) => <Branch key={i} node={child} path={`${path}.${i}`} depth={depth + 1} open={open} toggle={toggle} />)}</ul>}
  </li>
}

/** Black-and-white expandable sitemap. Group labels (BasicData, generation) are always open. */
export function SiteMap() {
  const [open, setOpen] = useState(() => paths(2))
  const all = paths(99)
  const toggle = (path: string) => setOpen((current) => { const next = new Set(current); if (!next.delete(path)) next.add(path); return next })
  const allOpen = [...all].every((path) => open.has(path))
  return <div className="sitemap">
    <button type="button" className="sitemap__all" onClick={() => setOpen(allOpen ? paths(0) : new Set(all))}>{allOpen ? 'Collapse all' : 'Expand all'}</button>
    <ul className="sitemap__tree"><Branch node={siteMap} path="0" depth={0} open={open} toggle={toggle} /></ul>
  </div>
}
