import { useEffect, useRef, useState } from 'react'
import { world } from '../../../config/stjornur'
import { chapters } from '../chapters'
import { ringTexture } from '../scene/ring'
import type { WorldApi } from '../scene/createWorld'
import { defaults, forget, load, read, save, toText, write, writeZone, type Zone } from './ringTuning'
import './tuner.css'

type Slider = { path: string; label: string; min: number; max: number; step: number; hint?: string }
type Swatch = { path: string; label: string }
type Group = { name: string; open?: boolean; reload?: boolean; swatches?: Swatch[]; sliders: Slider[] }
const s = (path: string, label: string, min: number, max: number, step = 0.01, hint?: string): Slider => ({ path, label, min, max, step, hint })

const GROUPS: Group[] = [
  { name: '颜色与亮度', open: true, swatches: [{ path: 'look.colorInner', label: '内层' }, { path: 'look.colorMiddle', label: '中层' }, { path: 'look.colorOuter', label: '外层' }], sliders: [
    s('look.brightness', '亮度', 0, 1.5), s('look.fill', '暗部补光', 0, 4, 0.05, '背光面和阴影里的亮度'), s('look.contrast', '明暗反差', 0.3, 3, 0.05, '越高，暗的环线越暗'), s('look.opacity', '不透明度', 0, 2),
    s('look.middleAt', '中层起点', 0.01, 1), s('look.outerAt', '外层起点', 0, 1),
  ] },
  { name: '质感', open: true, sliders: [
    s('look.clumps', '絮状感', 0, 1, 0.01, '0 = 完全平整，1 = 上一版的棉絮感'), s('look.stretch', '沿轨道拉长', 0.5, 10, 0.1, '越大越像拉丝，越小越像团块'), s('look.grain', '细颗粒', 0, 1.5), s('look.relief', '起伏阴影', 0, 1.5), s('look.waves', '边缘波动', 0, 3), s('thickness', '环的厚度', 0.05, 2.5),
  ] },
  { name: '环纹', open: true, sliders: [
    s('look.lineContrast', '环线深浅差', 0, 2.5, 0.01, '0 = 每个分区是一整片'), s('look.lineWidth', '环线粗细', 0.2, 5, 0.05), s('look.lineSoftness', '环线柔和', 0.05, 5, 0.05), s('look.seed', '随机排列', 1, 60, 1, '换一套环线的排法'),
  ] },
  { name: '蓝色能量', swatches: [{ path: 'look.glowColor', label: '能量色' }], sliders: [
    s('look.glow', '内圈强度', 0, 3), s('look.glowReach', '向外延伸', 0.02, 1), s('look.spots', '散落光斑', 0, 2),
  ] },
  { name: '雾与景深', sliders: [
    s('haze.front', '前景雾', 0, 2), s('haze.middle', '中段雾', 0, 1), s('haze.brightness', '雾的亮度', 0, 4, 0.05), s('haze.puff', '雾的团块感', 0, 1), s('haze.glow', '雾里的蓝光', 0, 3), s('haze.thickness', '雾的厚度', 0.1, 3), s('look.blur', '前景失焦', 0, 1.5),
  ] },
  { name: '环上的碎石', sliders: [s('look.rockLight', '碎石亮度', 0, 6, 0.05), s('look.rockAmount', '碎石数量', 0, 1)] },
  { name: '尺寸与精度', reload: true, sliders: [
    s('inner', '内半径', 11, 20, 0.1, '星球半径是 10'), s('outer', '外半径', 18, 36, 0.1), s('radPerSecond', '转速', 0, 0.1, 0.001), s('layers.desktop', '薄片层数', 1, 14, 1, '越多越慢'), s('haze.steps.desktop', '雾的采样', 6, 48, 1, '越多越慢'), s('haze.resolution', '雾的清晰度', 0.15, 1, 0.01, '越高越慢'),
  ] },
]
/** Values that are only read while the world is built. */
const structure = () => GROUPS.filter((g) => g.reload).flatMap((g) => g.sliders.map((x) => read(world.ring, x.path))).join()
const builtWith = structure()
const ZONE: [keyof Zone, string, number, number, number][] = [['at', '起点', 0, 1, 0.001], ['density', '密度', 0, 1, 0.01], ['light', '亮度', 0, 1, 0.01], ['width', '线宽', 0.0005, 0.08, 0.0005], ['dv', '密度变化', 0, 1.5, 0.01], ['lv', '亮度变化', 0, 1.5, 0.01]]
const VIEWS: [string, string][] = [['ring', '成环'], ['shield', '护盾'], ['humans', '人类'], ['system', '全景']]

const refreshAll = (api: WorldApi | null) => api?.refreshRing()

function Range({ label, hint, value, base, min, max, step, onChange }: { label: string; hint?: string; value: number; base: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return <div className={`tuner__row ${value !== base ? 'tuner__row--changed' : ''}`} title={hint}>
    <button type="button" className="tuner__name" onClick={() => onChange(base)} title="点一下恢复这一项的默认值">{label}</button>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    <input type="number" aria-label={`${label} 数值`} min={min} max={max} step={step} value={value} onChange={(e) => { if (e.target.value !== '' && Number.isFinite(Number(e.target.value))) onChange(Math.min(max, Math.max(min, Number(e.target.value)))) }} />
  </div>
}

/** Cross-section of the ring from the planet (left) outwards. */
function Profile({ version }: { version: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current, g = canvas?.getContext('2d')
    if (!canvas || !g) return
    const texture = ringTexture(), data = texture.image.data as Uint8Array, n = texture.image.width, picture = g.createImageData(canvas.width, 1)
    const { look } = world.ring, rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)), a = rgb(look.colorInner), b = rgb(look.colorMiddle), c = rgb(look.colorOuter)
    const ss = (lo: number, hi: number, x: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t) }
    for (let i = 0; i < canvas.width; i++) {
      const x = i / canvas.width, k = Math.floor(x * n) * 4, m = ss(0, Math.max(look.middleAt, 0.01), x), o = ss(look.outerAt, look.outerAt + 0.12, x)
      for (let ch = 0; ch < 3; ch++) picture.data[i * 4 + ch] = ((a[ch] * (1 - m) + b[ch] * m) * (1 - o) + c[ch] * o) * (data[k] / 255) ** (look.contrast / 2) * (data[k + 3] / 255)
      picture.data[i * 4 + 3] = 255
    }
    for (let y = 0; y < canvas.height; y++) g.putImageData(picture, 0, y)
    texture.dispose()
  }, [version])
  return <figure className="tuner__profile"><canvas ref={ref} width={640} height={36} /><figcaption><span>靠近星球</span><span>最外圈</span></figcaption></figure>
}

/**
 * Console for the ring, in Chinese for the owner of the site. Only loaded by the dev server, at
 * /work/stjornur/?tune.
 */
export default function RingTuner({ api, ready }: { api: React.RefObject<WorldApi | null>; ready: boolean }) {
  const [version, setVersion] = useState(0)
  const [open, setOpen] = useState(true)
  const [plain, setPlain] = useState(false)
  const [message, setMessage] = useState('')
  const [text, setText] = useState<string | null>(null)

  const changed = () => { save(); setVersion((v) => v + 1); setMessage(''); refreshAll(api.current) }
  useEffect(() => { document.documentElement.classList.toggle('tuner-plain', plain); return () => document.documentElement.classList.remove('tuner-plain') }, [plain])

  const set = (path: string, value: number | string) => { write(path, value); changed() }
  const setZone = (i: number, key: keyof Zone, value: number) => { writeZone(i, key, value); changed() }
  const copy = async () => {
    const value = toText()
    try { await navigator.clipboard.writeText(value); setMessage('已复制，直接粘贴给 Claude 就行') } catch { setText(value); setMessage('浏览器不允许自动复制，请在下面手动全选复制') }
  }
  const paste = () => {
    let count = 0
    try { count = load(JSON.parse(text ?? '')) } catch { setMessage('这段文字不是有效的参数'); return }
    if (!count) { setMessage('没有找到能用的参数'); return }
    setText(null); changed(); setMessage(`已载入 ${count} 项参数`)
  }
  const [sure, setSure] = useState(false)
  const reset = () => { if (!sure) { setSure(true); return } setSure(false); load(defaults); changed(); forget() }
  /** Shows the defaults while the button is held. */
  const held = useRef<unknown>(null)
  const compare = (on: boolean) => {
    if (on && !held.current) { held.current = structuredClone(world.ring); load(defaults); refreshAll(api.current) }
    else if (!on && held.current) { load(held.current); held.current = null; refreshAll(api.current) }
  }
  const go = (id: string) => document.querySelectorAll<HTMLButtonElement>('.world__index button')[chapters.findIndex((c) => c.id === id)]?.click()

  if (!open) return <button type="button" className="tuner-open" onClick={() => setOpen(true)}>星环参数</button>
  return <aside className="tuner" aria-label="星环调参面板">
    <header>
      <div className="tuner__bar"><strong>星环参数</strong><button type="button" onClick={() => setOpen(false)}>收起</button></div>
      <div className="tuner__buttons">{VIEWS.map(([id, name]) => <button type="button" key={id} onClick={() => go(id)}>{name}</button>)}<button type="button" onClick={() => api.current?.orbit(0, 400)}>俯视</button><button type="button" onClick={() => api.current?.orbit(0, -150)}>压低</button></div>
      <Profile version={version} />
      {!ready && <p className="tuner__message">滚动到 3D 区域后开始生效</p>}
    </header>
    <div className="tuner__body">
      {GROUPS.map((g) => <details key={g.name} open={g.open}>
        <summary>{g.name}{g.reload && <small>改完需重新载入</small>}</summary>
        {g.swatches && <div className="tuner__swatches">{g.swatches.map((c) => <label key={c.path}><input type="color" value={String(read(world.ring, c.path))} onChange={(e) => set(c.path, e.target.value)} /><span>{c.label}</span></label>)}</div>}
        {g.sliders.map((x) => <Range key={x.path} {...x} value={Number(read(world.ring, x.path))} base={Number(read(defaults, x.path))} onChange={(v) => set(x.path, v)} />)}
      </details>)}
      <details>
        <summary>逐个分区<small>从内到外 {world.ring.look.zones.length} 段</small></summary>
        {world.ring.look.zones.map((z, i) => <details key={i} className="tuner__zone">
          <summary>第 {i + 1} 段<small>{Math.round(z.at * 100)}%，{z.density < 0.1 ? '空隙' : `密度 ${z.density.toFixed(2)}`}</small></summary>
          {ZONE.map(([key, label, min, max, step]) => <Range key={key} label={label} min={min} max={max} step={step} value={z[key]} base={defaults.look.zones[i]?.[key] ?? z[key]} onChange={(v) => setZone(i, key, v)} />)}
        </details>)}
      </details>
    </div>
    <footer>
      {message && <p className="tuner__message" role="status">{message}</p>}
      {text !== null && <><textarea aria-label="参数文本" value={text} placeholder="把参数粘贴到这里" onChange={(e) => setText(e.target.value)} /><div className="tuner__buttons"><button type="button" onClick={paste}>载入</button><button type="button" onClick={() => setText(null)}>取消</button></div></>}
      {structure() !== builtWith && <button type="button" className="tuner__main" onClick={() => window.location.reload()}>重新载入页面，让尺寸生效</button>}
      <button type="button" className="tuner__main" onClick={() => void copy()}>复制全部参数</button>
      <div className="tuner__buttons">
        <button type="button" onPointerDown={() => compare(true)} onPointerUp={() => compare(false)} onPointerLeave={() => compare(false)} onPointerCancel={() => compare(false)}>按住看默认</button>
        <button type="button" aria-pressed={plain} onClick={() => setPlain(!plain)}>{plain ? '显示文字' : '隐藏文字'}</button>
        <button type="button" onClick={() => setText('')}>粘贴参数</button>
        <button type="button" onClick={reset} onBlur={() => setSure(false)}>{sure ? '再点一次确认' : '全部重置'}</button>
      </div>
    </footer>
  </aside>
}
