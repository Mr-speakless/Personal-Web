import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { skyRingTexture } from './ring'
import { NOISE, RING } from './glsl'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rockMaterial } from './rocks'
import type { Shared } from './planet'

const TILE = 40
const LENGTH = (TILE * 1860) / 1360
const RELIEF = 4.6
/** Latitude of the settlement; sets how high the ring's arch stands. */
const LATITUDE = 0.3
/** Heading of the ring's crown, left of the view: the ring rises from the right horizon. */
const CROWN = -0.87

const mirror = (x: number) => { const m = ((x % 2) + 2) % 2; return m > 1 ? 2 - m : m }

/** Small value noise for relief finer than the sandbox photograph can give. */
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
const noise2 = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b }
const ridged = (x: number, y: number) => { let s = 0, a = 0.5; for (let k = 0; k < 4; k++) { const n = 1 - Math.abs(2 * noise2(x, y) - 1); s += a * n * n; x = x * 2.07 + 13.1; y = y * 2.07 + 7.7; a *= 0.5 } return s }

/** Reads a texture back so props can sit on the terrain and grass can follow the moss. */
function sampler(texture: THREE.Texture) {
  const image = texture.image as HTMLImageElement | ImageBitmap
  const canvas = document.createElement('canvas')
  canvas.width = image.width; canvas.height = image.height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(image, 0, 0)
  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height)
  return (u: number, v: number, channel: number) => {
    const x = mirror(u) * (width - 1), y = (1 - mirror(v)) * (height - 1)
    const x0 = Math.floor(x), y0 = Math.floor(y), x1 = Math.min(x0 + 1, width - 1), y1 = Math.min(y0 + 1, height - 1), fx = x - x0, fy = y - y0
    const at = (i: number, j: number) => data[(j * width + i) * 4 + channel]
    return ((at(x0, y0) * (1 - fx) + at(x1, y0) * fx) * (1 - fy) + (at(x0, y1) * (1 - fx) + at(x1, y1) * fx) * fy) / 255
  }
}

/**
 * The protected region seen from the ground. The terrain is the author's hand-built sandbox: its
 * photograph is the colour, and a height map derived from it is the relief.
 */
export function createGround(shared: Shared, maps: { color: THREE.Texture; normal: THREE.Texture; data: THREE.Texture; rock: THREE.Texture }, stoneShapes: THREE.BufferGeometry[], plants: THREE.Object3D, lowPower: boolean) {
  const scene = new THREE.Scene()
  const fog = new THREE.Color(0.030, 0.082, 0.122)
  scene.fog = new THREE.FogExp2(fog, 0.0165)
  const color = sampler(maps.color), data = sampler(maps.data)
  for (const t of [maps.color, maps.normal, maps.data]) { t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping }

  const CENTRE = { x: 0.9, z: -8.6 }, EYE = { x: -2.4, z: 0.6 }
  /** Where the visitor stands: at the edge of the camp, eyes at the height of a person's. */
  const STAND = { x: -0.5, z: -5.2 }
  const uvAt = (x: number, z: number): [number, number] => [x / TILE + 0.5, -z / LENGTH]
  const FLOOR = data(...uvAt(CENTRE.x, CENTRE.z), 0) * RELIEF
  const heightAt = (x: number, z: number) => {
    const [u, v] = uvAt(x, z)
    // Mountains stand all around, far enough away to be mountains.
    const out = Math.hypot(x - EYE.x, z - EYE.z), far = Math.min(1, Math.max(0, out - 24) / 46), peaks = far * far * (3 - 2 * far) * (2 + 17 * ridged(x * 0.021 + 5, z * 0.021 + 2) ** 1.7)
    // Eroded shelves on the rough parts, a trodden floor around the settlement.
    const away = Math.min(1, Math.max(0, (Math.hypot((x - CENTRE.x) / 1.35, z - CENTRE.z) - 2.2) / 5)), rough = 0.18 + 0.82 * away
    const base = data(u, v, 0) * RELIEF, crag = ridged(x * 0.16 + 3, z * 0.16), detail = ridged(x * 0.62, z * 0.62 + 9)
    return base * (0.35 + 0.65 * away) + FLOOR * (1 - away) * 0.65 + (crag - 0.42) * 1.5 * rough + (detail - 0.4) * 0.13 * rough + (noise2(x * 2.1, z * 2.1) - 0.5) * 0.03 + peaks
  }

  // Rings around the viewer, fine underfoot and coarse at the horizon, closed in every direction.
  const spokes = lowPower ? 300 : 900, rings = lowPower ? 150 : 340
  const vertices = new Float32Array((spokes + 1) * (rings + 1) * 3), coords = new Float32Array((spokes + 1) * (rings + 1) * 2), faces: number[] = []
  for (let j = 0, i = 0; j <= rings; j++) for (let k = 0; k <= spokes; k++, i++) {
    const r = 0.02 + 132 * Math.pow(j / rings, 3.1) + 2.2 * (j / rings), a = (k / spokes) * Math.PI * 2, x = EYE.x + Math.sin(a) * r, z = EYE.z - Math.cos(a) * r
    vertices.set([x, heightAt(x, z), z], i * 3); coords.set(uvAt(x, z), i * 2)
    if (j < rings && k < spokes) faces.push(i, i + 1, i + spokes + 1, i + 1, i + spokes + 2, i + spokes + 1)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3)); geometry.setAttribute('uv', new THREE.BufferAttribute(coords, 2)); geometry.setIndex(faces)
  geometry.computeVertexNormals()
  geometry.computeTangents()
  const terrainMaterial = new THREE.MeshStandardMaterial({ map: maps.color, normalMap: maps.normal, roughness: 0.94, metalness: 0, envMapIntensity: 0.5 })
  terrainMaterial.normalScale.set(0.3, 0.3)
  terrainMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: shared.uTime, uEnergy: shared.uEnergy, tData: { value: maps.data }, tRock: { value: maps.rock } })
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec2 vG;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position; vG=uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vW; varying vec2 vG; uniform float uTime; uniform vec3 uEnergy; uniform sampler2D tData,tRock; float wet; vec3 rockTri(vec3 p,vec3 w){ return texture2D(tRock,p.zy).rgb*w.x+texture2D(tRock,p.xz).rgb*w.y+texture2D(tRock,p.xy).rgb*w.z; } float stoneH;`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        vec3 gd=texture2D(tData,vG).rgb; wet=smoothstep(.25,.6,gd.g)*smoothstep(.46,.36,fbm(vW*.5)); vec3 gn=normalize(cross(dFdx(vW),dFdy(vW))); gn*=sign(gn.y); vec3 tw=pow(abs(gn),vec3(4.)); tw/=tw.x+tw.y+tw.z;
        vec3 ra=rockTri(vW*.23,tw), rb=rockTri(vW*.91+.37,tw), rc=rockTri(vW*3.7+.11,tw); float closeUp=1.-smoothstep(3.,18.,length(vViewPosition)); stoneH=dot(ra*.45+rb*.35+rc*.2*closeUp,vec3(.33));
        vec3 stoneC=pow(ra*.4+rb*.4+rc*.2,vec3(1.6)); float slope=smoothstep(.93,.70,gn.y); vec3 sand=diffuseColor.rgb; float sl=dot(sand,vec3(.33)); sand=mix(vec3(sl),sand,.55)*vec3(.88,.98,1.10);
        // Bare rock on the slopes, sand and dry moss in the hollows, all under the same cold light.
        vec3 floorC=sand*(.65+stoneH*.85); vec3 cliff=mix(vec3(dot(stoneC,vec3(.33))),stoneC,.35)*vec3(.62,.70,.80)*.92; diffuseColor.rgb=mix(floorC,cliff,clamp(slope+.25*smoothstep(.5,.7,fbm(vW*.7)),0.,1.)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.006,.045,.062),wet*.9);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.12+.12*vnoise(vec3(vW.xz*3.,uTime*.4)),wet);')
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); float hh=stoneH*.016*(1.-wet)*(1.-smoothstep(4.,16.,length(vViewPosition))*.92); vec3 r1=cross(sy,normal), r2=cross(normal,sx); float de=dot(sx,r1); normal=normalize(abs(de)*normal-sign(de)*(dFdx(hh)*r1+dFdy(hh)*r2)*1.); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        float vein=smoothstep(.978,.998,1.-abs(2.*fbm(vW*.55+3.)-1.))*smoothstep(.35,.75,gd.b); totalEmissiveRadiance+=vec3(.08,.55,.75)*vein*(.35+.2*sin(uTime*.8+vW.x*.4))*smoothstep(9.,20.,length(vViewPosition));`)
  }
  const terrain = new THREE.Mesh(geometry, terrainMaterial)
  terrain.receiveShadow = true; terrain.castShadow = true
  scene.add(terrain)

  // ── Life: moss tufts where the sandbox is green ──
  let seed = 41
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const blade = new THREE.BufferGeometry()
  { const p: number[] = [], n: number[] = []
    for (let i = 0; i < 5; i++) { const a = i * 1.257, c = Math.cos(a), s = Math.sin(a), lean = 0.5; p.push(-s * 0.13, 0, c * 0.13, s * 0.13, 0, -c * 0.13, c * lean, 1, s * lean); for (let k = 0; k < 3; k++) n.push(c * 0.3, 0.95, s * 0.3) }
    blade.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); blade.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)) }
  const centre = CENTRE
  const grassCount = lowPower ? 9000 : 42000
  const grassMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.5 })
  grassMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shared.uTime
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=instanceMatrix[3].xyz; transformed.xz+=position.y*vec2(sin(uTime*1.3+ip.x*.7+ip.z*.4),cos(uTime*1.1+ip.z*.6))*.16;')
  }
  const grass = new THREE.InstancedMesh(blade, grassMaterial, grassCount)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3(), tint = new THREE.Color()
  let placed = 0
  for (let i = 0; i < grassCount * 9 && placed < grassCount; i++) {
    const depth = 0.25 + Math.pow(rand(), 1.7) * 9, way = rand() * 6.283, x = EYE.x + Math.sin(way) * depth, z = EYE.z - Math.cos(way) * depth, [u, v] = uvAt(x, z)
    const r = color(u, v, 0), g = color(u, v, 1), b = color(u, v, 2)
    if (noise2(x * 0.42 + 5, z * 0.42) < 0.46 || Math.hypot((x - centre.x) / 1.35, z - centre.z) < 2.6 && rand() < 0.9 || r + g + b > 2.1) continue
    const size = 0.010 + rand() * rand() * 0.026
    m.compose(p.set(x, heightAt(x, z) - 0.004, z), q.setFromEuler(e.set((rand() - 0.5) * 0.5, rand() * 6.3, (rand() - 0.5) * 0.5)), s.set(size, size * (0.8 + rand() * 0.9), size))
    grass.setMatrixAt(placed, m); grass.setColorAt(placed, tint.setRGB(0.05 + rand() * 0.08, 0.095 + rand() * 0.09, 0.070 + rand() * 0.06)); placed++
  }
  grass.count = placed; grass.receiveShadow = true
  scene.add(grass)

  // ── Loose stones, denser towards the viewer ──
  const stoneMaterial = rockMaterial({ rock: maps.rock }).material
  stoneMaterial.color.setRGB(0.62, 0.74, 0.88)
  for (const g of stoneShapes) {
    const n = lowPower ? 140 : 480, stones = new THREE.InstancedMesh(g, stoneMaterial, n)
    for (let i = 0; i < n; i++) {
      const depth = 0.5 + Math.pow(rand(), 1.6) * 34, way = rand() * 6.283, x = EYE.x + Math.sin(way) * depth, z = EYE.z - Math.cos(way) * depth, k = (0.008 + Math.pow(rand(), 7) * 0.16) * (0.4 + depth * 0.05) * (Math.hypot((x - centre.x) / 1.35, z - centre.z) < 3.4 ? 0.3 : 1)
      stones.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) + k * 0.2, z), q.setFromEuler(e.set(rand() * 6, rand() * 6, rand() * 6)), s.set(k, k * (0.6 + rand() * 0.5), k)))
    }
    stones.castShadow = stones.receiveShadow = true
    scene.add(stones)
  }

  // ── The settlement ──
  // A person is 0.056 units tall and a tent about three times that; the hills around are a hundred times higher.
  const TENTS = 74, SIZE = 0.23
  // Hide tents: sagging skins over a cone of poles, lit from inside through the door and the seams.
  const paint = (g: THREE.BufferGeometry, colour: (y: number, angle: number) => [number, number, number]) => {
    const gp = g.getAttribute('position'), c = new Float32Array(gp.count * 3)
    for (let i = 0; i < gp.count; i++) c.set(colour(gp.getY(i), Math.atan2(gp.getZ(i), gp.getX(i))), i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(c, 3))
    return g.index ? g.toNonIndexed() : g
  }
  const skin = new THREE.ConeGeometry(0.42, 0.78, 44, 14, true); skin.translate(0, 0.39, 0)
  { const tp = skin.getAttribute('position'); for (let i = 0; i < tp.count; i++) { const y = tp.getY(i) / 0.78, a = Math.atan2(tp.getZ(i), tp.getX(i)), fold = 1 - 0.16 * Math.sin(y * Math.PI) - 0.055 * Math.abs(Math.sin(a * 4.5)) * (1 - y); tp.setX(i, tp.getX(i) * fold); tp.setZ(i, tp.getZ(i) * fold); if (y < 0.05) tp.setY(i, -0.04 + 0.035 * Math.sin(a * 9)) } }
  const pole = (i: number) => { const g = new THREE.CylinderGeometry(0.006, 0.010, 1.08, 5); g.translate(0, 0.54, 0); g.rotateZ(0.44); g.translate(0.44, -0.02, 0); g.rotateY((i / 9) * Math.PI * 2 + 0.2); return paint(g, () => [0.16, 0.12, 0.10]) }
  // Vertex blue above 1 marks the glow; the material turns it into light.
  const tent = mergeGeometries([paint(skin, (y, a) => { const seam = Math.pow(Math.abs(Math.sin(a * 4.5)), 14), door = Math.abs(a - 1.2) < 0.17 - y * 0.24 ? 1 : 0, dye = Math.abs(y - 0.42) < 0.03 ? 0.45 : 1; return door ? [1, 0.5, 3] : [0.36 * dye, 0.29 * dye * dye, (0.24 + seam * 0) * dye] }), ...Array.from({ length: 9 }, (_, i) => pole(i))])!
  tent.computeVertexNormals()
  const hide = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide })
  hide.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHigh=position.y;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHigh;').replace('#include <color_fragment>', 'float door=step(1.5,vColor.b); diffuseColor.rgb*=mix(vColor.rgb,vec3(.1),door);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=vec3(1.,.42,.12)*(door*1.5*smoothstep(.4,.0,vHigh)+(1.-door)*.10*smoothstep(.62,.05,vHigh));')
  }
  const tents = new THREE.InstancedMesh(tent, hide, TENTS)
  const fires: THREE.Vector3[] = [new THREE.Vector3(centre.x, 0, centre.z)]
  // Camps grow in clusters along trodden rings around the fire; a few families live closer to the lookout.
  for (let i = 0; i < TENTS; i++) {
    const near = i >= TENTS - 12, ring = i % 4, a = i * 2.399 + rand() * 0.5, r = [1.2, 1.75, 2.4, 3.1][ring] + rand() * 0.5
    const x = near ? EYE.x + 0.9 + rand() * 3.1 : centre.x + Math.cos(a) * r * 1.45, z = near ? EYE.z - 3.1 - rand() * 1.7 : centre.z + Math.sin(a) * r, k = SIZE * (0.72 + rand() * 0.5)
    // Nothing may stand right in front of the visitor.
    if (Math.hypot(x - STAND.x, z - STAND.z) < 1.6) { tents.setMatrixAt(i, m.makeScale(0, 0, 0)); continue }
    m.compose(p.set(x, heightAt(x, z) - 0.012, z), q.setFromEuler(e.set(0, Math.atan2(centre.x - x, centre.z - z) - 0.4 + (rand() - 0.5) * 1.6, 0)), s.set(k, k * (0.9 + rand() * 0.35), k)); tents.setMatrixAt(i, m)
    if (i % 5 === 0 || (near && i % 3 === 0)) fires.push(new THREE.Vector3(x + 0.15, 0, z + 0.13))
  }
  // The fire closest to the visitor.
  fires.push(new THREE.Vector3(STAND.x + 0.62, 0, STAND.z - 1.02))
  // Racks with drying hides, standing stones with a trace of ore, and pack animals at the edge of the camp.
  const stick = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, w = 0.012) => { const from = new THREE.Vector3(x0, y0, z0), to = new THREE.Vector3(x1, y1, z1), g = new THREE.CylinderGeometry(w * 0.8, w, from.distanceTo(to), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.clone().sub(from).normalize())); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return paint(g, () => [0.17, 0.13, 0.11]) }
  const pelt = (x: number, w: number, drop: number) => { const g = new THREE.PlaneGeometry(w, drop, 5, 5); const gp = g.getAttribute('position'); for (let i = 0; i < gp.count; i++) gp.setZ(i, Math.sin(gp.getX(i) * 30) * 0.012); g.translate(x, 0.36 - drop / 2, 0); return paint(g, (y) => [0.34, 0.25 + y * 0.1, 0.2]) }
  const rack = mergeGeometries([stick(-0.3, 0, -0.08, -0.3, 0.4, 0.01), stick(-0.3, 0, 0.08, -0.3, 0.4, -0.01), stick(0.3, 0, -0.08, 0.3, 0.4, 0.01), stick(0.3, 0, 0.08, 0.3, 0.4, -0.01), stick(-0.36, 0.37, 0, 0.36, 0.37, 0), pelt(-0.17, 0.16, 0.24), pelt(0.02, 0.13, 0.2), pelt(0.18, 0.14, 0.26)])!
  const blob = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(sx, sy, sz); g.translate(x, y, z); return paint(g, (h) => { const v = 0.10 + h * 0.35; return [v * 1.15, v, v * 0.9] }) }
  const animal = mergeGeometries([blob(0.13, 0.075, 0.065, 0, 0.17, 0), blob(0.06, 0.06, 0.05, -0.07, 0.215, 0), blob(0.045, 0.032, 0.03, -0.17, 0.17, 0), ...[[-0.08, 0.035], [-0.08, -0.035], [0.08, 0.035], [0.08, -0.035]].map(([x, z]) => stick(x, 0, z, x, 0.15, z, 0.014))])!
  const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide })
  // Weathering: stains and grain, so nothing in the camp looks new.
  plain.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOwn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn=position+instanceMatrix[3].xyz*3.;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vOwn;`).replace('#include <color_fragment>', '#include <color_fragment>\nfloat worn=fbm(vOwn*9.), grit=fbm(vOwn*vec3(60.,22.,60.)); diffuseColor.rgb*=mix(vec3(.42,.36,.30),vec3(1.12),smoothstep(.28,.62,worn))*(.62+.75*grit);')
  }
  const scatter = (g: THREE.BufferGeometry, material: THREE.Material, n: number, size: number, where: (i: number) => [number, number]) => {
    const mesh = new THREE.InstancedMesh(g, material, n)
    for (let i = 0; i < n; i++) { const [x, z] = where(i), k = size * (0.85 + rand() * 0.35); mesh.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) - 0.003, z), q.setFromEuler(e.set(0, rand() * 6.3, 0)), s.setScalar(k))) }
    mesh.castShadow = true; scene.add(mesh)
  }
  scatter(rack, plain, 16, SIZE * 0.85, (i) => { const a = i * 2.1, r = 1.7 + (i % 5) * 0.55; return i > 12 ? [EYE.x + 1.2 + (i - 13) * 0.8, EYE.z - 3.6 - rand() * 0.6] : [centre.x + Math.cos(a) * r * 1.4, centre.z + Math.sin(a) * r] })
  scatter(animal, plain, 26, SIZE * 0.9, (i) => { const c = i < 17 ? [centre.x - 5.4, centre.z + 1.6] : [EYE.x + 4.6, EYE.z - 4.4]; return [c[0] + (rand() - 0.5) * 1.8, c[1] + (rand() - 0.5) * 1.1] })

  const smooth = (lo: number, hi: number, x: number) => THREE.MathUtils.smoothstep(x, lo, hi)
  // ── What the camp leaves behind: hearths, skulls on poles, ribs and long bones ──
  const bone = (h: number): [number, number, number] => [0.40 + h * 0.1, 0.36 + h * 0.1, 0.285 + h * 0.1]
  const tube = (points: [number, number, number][], r0: number, r1: number, colour: (y: number) => [number, number, number] = () => bone(0)) => {
    const curve = new THREE.CatmullRomCurve3(points.map((v) => new THREE.Vector3(...v))), g = new THREE.TubeGeometry(curve, 14, 1, 7), gp = g.getAttribute('position'), c = new THREE.Vector3(), w = new THREE.Vector3()
    // The tube is built with radius 1 and then tapered from r0 to r1.
    for (let i = 0; i < gp.count; i++) { const k = Math.floor(i / 8) / 14; curve.getPointAt(Math.min(k, 1), c); w.fromBufferAttribute(gp, i).sub(c).multiplyScalar(r0 + (r1 - r0) * k).add(c); gp.setXYZ(i, w.x, w.y, w.z) }
    g.computeVertexNormals(); return paint(g, colour)
  }
  // Ox skull: broad brow, long narrow muzzle, dark sockets, and horns that sweep out and up. It faces +z.
  const cranium = new THREE.SphereGeometry(1, 26, 20)
  { const gp = cranium.getAttribute('position'); for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), y = gp.getY(i), z = gp.getZ(i), down = (1 - y) / 2, width = 0.115 - 0.066 * smooth(0.15, 0.8, down) + 0.014 * smooth(0.8, 1, down), socket = Math.exp(-(((Math.abs(x) - 0.72) / 0.26) ** 2) - ((down - 0.36) / 0.10) ** 2) * (z > -0.2 ? 1 : 0)
    gp.setXYZ(i, x * width * (1 - socket * 0.3), y * 0.19, z * (0.075 - 0.03 * down) * (1 - socket * 0.75)) } cranium.computeVertexNormals() }
  const socketed = paint(cranium, () => bone(0))
  { const gp = socketed.getAttribute('position'), c = socketed.getAttribute('color') as THREE.BufferAttribute; for (let i = 0; i < gp.count; i++) { const eye = Math.exp(-(((Math.abs(gp.getX(i)) - 0.062) / 0.022) ** 2) - ((gp.getY(i) - 0.052) / 0.026) ** 2), nose = gp.getZ(i) > 0 ? Math.exp(-(((Math.abs(gp.getX(i)) - 0.014) / 0.011) ** 2) - ((gp.getY(i) + 0.135) / 0.028) ** 2) : 0, k = 1 - 0.93 * Math.min(1, eye + nose); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k) } }
  const horn = (side: number) => tube([[side * 0.085, 0.13, 0], [side * 0.19, 0.145, 0.01], [side * 0.29, 0.2, 0.02], [side * 0.325, 0.31, 0.0], [side * 0.29, 0.4, -0.03]], 0.03, 0.004, (y) => { const v = 0.42 - y * 0.75; return [v * 1.05, v * 0.92, v * 0.76] })
  const skull = mergeGeometries([socketed, horn(1), horn(-1)])!
  const onPole = skull.clone(); onPole.translate(0, 0.86, 0.035)
  const strips = [-0.05, 0.03, 0.07].map((x, i) => { const g = new THREE.PlaneGeometry(0.022, 0.2 + i * 0.05, 1, 5); g.translate(x, 0.62 - i * 0.03, 0.02); return paint(g, () => i === 1 ? [0.10, 0.34, 0.38] : [0.34, 0.15, 0.10]) })
  onPole.translate(0, -0.86, 0); onPole.scale(0.55, 0.55, 0.55); onPole.translate(0, 0.86, 0)
  const totem = mergeGeometries([onPole, stick(0, -0.05, 0, 0.012, 0.92, 0, 0.016), stick(-0.12, 0.7, 0, 0.12, 0.715, 0, 0.009), ...strips])!
  const lying = skull.clone(); lying.rotateX(-1.15); lying.rotateZ(0.3); lying.translate(0, 0.055, 0)
  const rib = (z: number, size: number) => [1, -1].map((side) => tube([[0, 0.30 * size, z], [side * 0.15 * size, 0.29 * size, z + 0.01], [side * 0.225 * size, 0.16 * size, z + 0.03], [side * 0.17 * size, -0.03, z + 0.055]], 0.014, 0.007))
  const spine = Array.from({ length: 9 }, (_, i) => { const g = new THREE.IcosahedronGeometry(0.024, 1); g.scale(1, 1.1, 0.8); g.translate(0, 0.30 * (1 - Math.abs(i - 4) * 0.055), (i - 4) * 0.085); return paint(g, () => bone(0)) })
  const carcass = mergeGeometries([...[-4, -3, -2, -1, 0, 1, 2, 3].flatMap((i) => rib(i * 0.085, 1 - Math.abs(i + 0.5) * 0.055)), ...spine])!
  const longBone = (() => { const knob = (x: number, z: number) => { const g = new THREE.SphereGeometry(0.018, 8, 6); g.translate(x, 0.016, z); return paint(g, () => bone(0)) }; return mergeGeometries([tube([[-0.11, 0.016, 0], [0, 0.02, 0.006], [0.11, 0.016, 0]], 0.012, 0.012), knob(-0.115, 0.012), knob(-0.115, -0.012), knob(0.115, 0.012), knob(0.115, -0.012)])! })()
  // Hearth: a ring of sooty stones around burnt logs.
  const hearth = mergeGeometries([...Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * 6.283 + rand() * 0.2, k = 0.026 + rand() * 0.016, g = new THREE.IcosahedronGeometry(k, 1); g.scale(1.2, 0.8, 1); g.rotateY(rand() * 6); g.translate(Math.cos(a) * 0.135, k * 0.45, Math.sin(a) * 0.135); return paint(g, () => [0.15, 0.15, 0.16]) }),
    ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.047 + 0.3; return stick(Math.cos(a) * 0.105, 0.004, Math.sin(a) * 0.105, Math.cos(a) * 0.012, 0.115, Math.sin(a) * 0.012, 0.013) })])!
  // Long shelter: hides pulled over a row of bowed ribs.
  const vault = new THREE.CylinderGeometry(0.3, 0.3, 1.0, 26, 18, true, -Math.PI / 2, Math.PI); vault.rotateX(-Math.PI / 2)
  { const gp = vault.getAttribute('position'); for (let i = 0; i < gp.count; i++) { const sag = 1 - 0.07 * Math.abs(Math.sin(gp.getZ(i) * Math.PI * 4)), end = 1 - 0.22 * (Math.abs(gp.getZ(i)) * 2) ** 3; gp.setX(i, gp.getX(i) * sag * end); gp.setY(i, Math.abs(gp.getY(i)) * 1.25 * sag * end) } vault.computeVertexNormals() }
  const hoops = [-0.5, -0.25, 0, 0.25, 0.5].map((z) => { const k = Math.abs(z) === 0.5 ? 0.80 : 1.01; return tube([[-0.3 * k, 0, z], [-0.225 * k, 0.27 * k, z], [0, 0.38 * k, z], [0.225 * k, 0.27 * k, z], [0.3 * k, 0, z]], 0.014, 0.011) })
  const longTent = mergeGeometries([paint(vault, (y) => [0.30 + y * 0.1, 0.235 + y * 0.08, 0.19 + y * 0.05]), ...hoops])!;
  const placeAll = (g: THREE.BufferGeometry, spots: [number, number, number, number][]) => {
    const mesh = new THREE.InstancedMesh(g, plain, spots.length)
    spots.forEach(([x, z, k, turn], i) => mesh.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) - 0.002, z), q.setFromEuler(e.set(0, turn, 0)), s.setScalar(SIZE * k))))
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh)
  }
  const near = (x: number, z: number, k: number, turn: number): [number, number, number, number] => [STAND.x + x, STAND.z - z, k, turn]
  const camp = (n: number, k: number, r0: number, r1: number) => Array.from({ length: n }, (_, i): [number, number, number, number] => { const a = i * 2.399 + 1, r = r0 + (r1 - r0) * rand(); return [centre.x + Math.cos(a) * r * 1.4, centre.z + Math.sin(a) * r, k * (0.8 + rand() * 0.4), rand() * 6.3] })
    // Nothing may stand right in front of the visitor.
    .filter(([x, z]) => Math.hypot(x - STAND.x, z - STAND.z) > 1.75)
  placeAll(hearth, fires.map((f, i): [number, number, number, number] => [f.x, f.z, i ? 0.9 : 2.2, i]))
  placeAll(totem, [near(0.30, 1.02, 0.95, -0.25), near(1.42, 1.5, 0.95, -0.7), near(-1.3, 2.1, 1.0, 0.5), near(0.95, 2.5, 0.95, 0.2), near(-0.35, 2.9, 0.95, -0.3), ...camp(4, 1.0, 0.8, 1.5)])
  placeAll(lying, [near(0.40, 0.80, 0.42, 0.5), near(-0.30, 1.0, 0.42, -0.6), near(1.12, 1.18, 0.40, 2.4), near(0.9, 0.88, 0.40, -1.1), near(0.62, 1.62, 0.42, 0.2), ...camp(8, 0.5, 1.0, 3.0)])
  placeAll(carcass, [near(0.02, 1.32, 0.62, 1.15), near(1.75, 2.1, 0.8, 0.3), near(-1.5, 2.6, 0.9, -0.8), near(0.85, 2.0, 0.55, 2.2), ...camp(4, 0.8, 1.6, 3.4)])
  placeAll(longBone, [...Array.from({ length: 14 }, () => near(-0.5 + rand() * 1.8, 0.72 + rand() * 0.9, 0.32 + rand() * 0.25, rand() * 6.3)), ...camp(16, 0.45, 0.8, 3.6)])
  placeAll(longTent, [near(1.95, 2.05, 0.95, -0.9), near(-0.75, 2.2, 0.95, 0.9), near(0.35, 2.5, 0.95, 1.3), near(1.25, 2.75, 0.9, 0.4), near(-0.2, 1.85, 0.8, -0.5), ...camp(12, 1.0, 1.3, 3.2)])

  // ── Trees: quiver trees and shrubs (Poly Haven, CC0), in groves around the camp ──
  plants.updateMatrixWorld(true)
  const grow = (name: string, spots: [number, number, number][]) => plants.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !(o.material as THREE.Material).name.startsWith(name)) return
    const source = o.material as THREE.MeshStandardMaterial, leaf = source.name.endsWith('leaf')
    const material = new THREE.MeshStandardMaterial({ map: source.map, normalMap: source.normalMap, roughness: 0.9, envMapIntensity: 0.6, color: 0xb9c6c4, side: leaf ? THREE.DoubleSide : THREE.FrontSide, alphaTest: leaf ? 0.4 : 0 })
    const mesh = new THREE.InstancedMesh(o.geometry.clone().applyMatrix4(o.matrixWorld), material, spots.length)
    spots.forEach(([x, z, k], i) => mesh.setMatrixAt(i, m.compose(p.set(x, heightAt(x, z) - 0.004, z), q.setFromEuler(e.set(Math.sin(i * 7.1) * 0.07, i * 2.399, Math.cos(i * 5.3) * 0.07)), s.set(k, k * (0.88 + 0.24 * Math.abs(Math.sin(i * 3.7))), k))))
    mesh.castShadow = mesh.receiveShadow = true; scene.add(mesh)
  })
  const share = lowPower ? 0.5 : 1
  const grove = (n: number, x: number, z: number, rx: number, rz: number, k0: number, k1: number) => Array.from({ length: Math.round(n * share) }, (): [number, number, number] => { const an = rand() * 6.283, r = Math.sqrt(rand()); return [STAND.x + x + Math.cos(an) * r * rx, STAND.z - z + Math.sin(an) * r * rz, k0 + (k1 - k0) * rand() ** 1.5] })
  grow('quiver_tree_02', [...grove(20, 2.1, 3.0, 0.9, 0.7, 0.10, 0.20), ...grove(16, -1.9, 3.5, 1.2, 0.7, 0.09, 0.18), ...grove(24, 5.5, 7.5, 3.0, 1.6, 0.12, 0.24), ...grove(5, 1.35, 1.75, 0.35, 0.3, 0.09, 0.15)])
  grow('quiver_tree_01', [...grove(9, 2.4, 3.3, 0.9, 0.7, 0.10, 0.16), ...grove(7, -2.1, 3.8, 1.1, 0.7, 0.09, 0.14), ...grove(12, 5.5, 8, 3.2, 1.6, 0.11, 0.17)])
  grow('shrub_04', [...grove(18, 2.0, 2.7, 1.1, 0.8, 0.10, 0.20), ...grove(14, -1.7, 3.1, 1.3, 0.8, 0.10, 0.20), ...grove(10, 0.4, 1.5, 1.4, 0.5, 0.07, 0.12)])

  tents.castShadow = tents.receiveShadow = true
  scene.add(tents)

  const fireSeeds: number[] = [], firePositions: number[] = []
  fires.forEach((f, i) => { f.y = heightAt(f.x, f.z); firePositions.push(f.x, f.y + (i ? 0.022 : 0.05), f.z); fireSeeds.push(i ? 0.11 + rand() * 0.06 : 0.30) })
  const fireGeometry = new THREE.BufferGeometry()
  fireGeometry.setAttribute('position', new THREE.Float32BufferAttribute(firePositions, 3)); fireGeometry.setAttribute('info', new THREE.Float32BufferAttribute(fireSeeds, 1))
  const uPixel = { value: 1 }
  const flames = new THREE.Points(fireGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uPixel },
    vertexShader: 'attribute float info; uniform float uTime,uPixel; varying float vF; varying float vSeed; void main(){ vec4 mv=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; vF=.8+.2*sin(uTime*9.+position.x*31.)*sin(uTime*6.3+position.z*17.); vSeed=position.x*13.+position.z*7.; gl_PointSize=info*1500./-mv.z*uPixel; }',
    // Tongues torn upwards by noise, over a soft pool of light.
    fragmentShader: /* glsl */`${NOISE} uniform float uTime; varying float vF; varying float vSeed; void main(){ vec2 q=(gl_PointCoord-.5)*2.; float d=length(q); float y=clamp((.16-q.y)/.72,0.,1.); float n=vnoise(vec3(q.x*9.,q.y*6.+uTime*3.2,vSeed)), n2=vnoise(vec3(q.x*22.,q.y*13.+uTime*5.,vSeed+4.));
      float x=q.x+(n-.5)*.30*y+(n2-.5)*.10*y; float body=1.-smoothstep(0.,1.,abs(x)/(.20*(1.-y)+.015)); float fl=body*smoothstep(1.,.45,y+n2*.55)*step(q.y,.16)*smoothstep(-.01,.08,y+.04); gl_FragColor=vec4((mix(vec3(3.6,1.05,.16),vec3(4.6,2.6,.85),body*(1.-y))*fl+vec3(1.,.42,.12)*exp(-d*d*7.)*.17)*vF*smoothstep(1.,.7,d),1.); }`,
  }))
  flames.renderOrder = 5
  scene.add(flames)
  const fireLight = new THREE.PointLight(0xff8a3c, 1.5, 5, 1.8)
  fireLight.position.set(centre.x, fires[0].y + 0.32, centre.z)
  scene.add(fireLight)
  const nearFire = new THREE.PointLight(0xff8236, 0.16, 1.5, 1.7)
  nearFire.position.copy(fires[fires.length - 1]); nearFire.position.y += 0.07
  scene.add(nearFire)

  // Smoke from the larger fires: soft, slow, leaning with the wind.
  const smokeAt: number[] = [], smokeSeeds: number[] = []
  fires.filter((_, i) => i % 3 === 0).slice(0, 7).forEach((f, c) => { for (let i = 0; i < 26; i++) { smokeAt.push(f.x, f.y, f.z); smokeSeeds.push(i / 26, rand(), c ? 0.6 : 1) } })
  const smokeGeometry = new THREE.BufferGeometry()
  smokeGeometry.setAttribute('position', new THREE.Float32BufferAttribute(smokeAt, 3)); smokeGeometry.setAttribute('info', new THREE.Float32BufferAttribute(smokeSeeds, 3))
  const smoke = new THREE.Points(smokeGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uPixel },
    vertexShader: 'attribute vec3 info; uniform float uTime,uPixel; varying vec2 vA; void main(){ float k=fract(info.x+uTime*.035); vec3 p=position; p.y+=.04+k*1.5*info.z; p.x+=k*k*.75+sin(k*7.+info.y*6.+uTime*.3)*.035*k; p.z+=(info.y-.5)*.14*k; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(.05+k*.42)*info.z*920./-mv.z*uPixel; vA=vec2(smoothstep(0.,.08,k)*pow(1.-k,1.5),k); }',
    fragmentShader: 'varying vec2 vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(mix(vec3(.30,.19,.12),vec3(.15,.19,.22),smoothstep(0.,.25,vA.y)),pow(max(1.-d,0.),1.5)*vA.x*.13); }',
  }))
  smoke.renderOrder = 4; smoke.frustumCulled = false
  scene.add(smoke)

  // A spirit stone that made it through, glowing among the craters.
  const stoneAt = new THREE.Vector3(-6.4, 0, -14.5); stoneAt.y = heightAt(stoneAt.x, stoneAt.z) + 0.16
  const stoneLight = new THREE.PointLight(world.energy, 1.6, 5, 1.6)
  stoneLight.position.copy(stoneAt).add(new THREE.Vector3(0, 0.4, 0.3))
  scene.add(stoneLight)

  const sun = new THREE.DirectionalLight(0xcfe0f2, 3.4)
  sun.position.set(-34, 17, -6); sun.target.position.set(0, 1, -14)
  sun.castShadow = true
  // Nothing that casts a shadow here ever moves, so one shadow map is enough.
  sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 22, bottom: -22, near: 5, far: 95 })
  scene.add(sun, sun.target, new THREE.HemisphereLight(0x8fc0dc, 0x26303a, 1.35))

  // ── Sky: the real ring geometry seen from the surface, plus meteors that break on it ──
  // Looking towards the equator: `side` is east, `up` the zenith, `ahead` the way to the ring's crown.
  const axis = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3(Math.cos(LATITUDE), Math.sin(LATITUDE), 0), crown = new THREE.Vector3(Math.sin(LATITUDE), -Math.cos(LATITUDE), 0)
  const south = axis.clone().multiplyScalar(Math.cos(CROWN)).addScaledVector(crown, Math.sin(CROWN)), east = crown.clone().multiplyScalar(Math.cos(CROWN)).addScaledVector(axis, -Math.sin(CROWN))
  // Creatures on the ring, as directions. So much air lies in between that only a stain of light arrives.
  const lights = ([[0.52, 16.4, 0.050], [0.80, 20.2, 0.062], [0.98, 23.4, 0.040], [0.36, 14.6, 0.030]] as const).map(([an, r, size]) => {
    const w = new THREE.Vector3(Math.cos(an) * r, 0, Math.sin(an) * r).addScaledVector(up, -10)
    return new THREE.Vector4(...new THREE.Vector3(w.dot(south), w.dot(up), -w.dot(east)).normalize().toArray(), size)
  })
  // The soft part of the sky (air, Milky Way, ring, aurora) is computed at half resolution; stars and
  // meteors are added at full resolution. Alpha holds how much of the starlight gets through.
  const uSize = { value: new THREE.Vector2(4, 4) }
  const skyRing = skyRingTexture()
  const dome = new THREE.SphereGeometry(180, 48, 32), half = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }), softScene = new THREE.Scene()
  const soft = new THREE.Mesh(dome, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { ...shared, uRing: { value: skyRing }, uLights: { value: lights }, uSouth: { value: south }, uUp: { value: up }, uEast: { value: east }, uFog: { value: fog }, uSunDir: { value: sun.position.clone().sub(sun.target.position).normalize() } },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=(projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.)).xyww; }',
    fragmentShader: /* glsl */`
      ${NOISE} ${RING}
      #define AURORA ${lowPower ? 12 : 24}
      uniform vec4 uLights[4]; uniform vec3 uSouth,uUp,uEast,uFog,uEnergy,uSunDir; uniform float uTime; varying vec3 vD;
      vec3 toWorld(vec3 d){ return uSouth*d.x+uUp*d.y-uEast*d.z; }
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); float s=max(dot(d,uSunDir),0.); float air=exp(-h*5.5);
        // Air between the ground and space: luminous near the horizon, clear overhead.
        vec3 col=mix(vec3(.0035,.011,.025),vec3(.045,.125,.185),air)+vec3(.05,.085,.10)*exp(-h*16.)+vec3(.34,.24,.17)*pow(s,7.)*air*.35;
        float clear=smoothstep(.03,.42,h);
        vec3 ax=normalize(vec3(.78,.42,.46)); vec3 wv=vec3(fbm3(d*3.),fbm3(d*3.+7.),fbm3(d*3.+13.))-.5; float mw=exp(-pow((dot(d,ax)+wv.x*.16)/.15,2.)); float lane=smoothstep(.40,.66,fbm3(d*6.+wv*2.+20.)); float milk=mw*(.35+fbm3(d*9.+wv*3.))*(1.-lane*.75);
        col+=(vec3(.050,.085,.125)*milk+vec3(.006,.024,.036)*smoothstep(.45,.8,fbm3(d*2.6+4.)))*clear;
        vec3 w=toWorld(d), o=uUp*10.; float t=-o.y/w.y; float occ=0., pass=1.;
        if(t>0.&&d.y>-.02){ vec3 hit=o+w*t; float r=length(hit.xz); // From below the ring fills more of the sky than its true radii would.
          r=uRingR.x+(r-11.9)/27.*(uRingR.y-uRingR.x); vec4 k=textureLod(uRing,vec2(clamp((r-uRingR.x)/(uRingR.y-uRingR.x),0.,1.),.5),5.6); k=mix(k,ringAt(r),.14); k.a*=smoothstep(uRingR.x-.1,uRingR.x+.9,r)*smoothstep(uRingR.y+.1,uRingR.y-2.2,r); float x=(r-uRingR.x)/(uRingR.y-uRingR.x); float an=atan(hit.z,hit.x)+uTime*.002; float cl=fbm3(vec3(cos(an)*r*.8,r*1.4,sin(an)*r*.8)), fi=fbm3(vec3(cos(an)*r*5.,r*9.,sin(an)*r*5.));
          // Body: the dust is looked at in two depths, so banks shade each other instead of lying flat.
          float up2=fbm3(vec3(cos(an)*(r+.35)*.8,(r+.35)*1.4,sin(an)*(r+.35)*.8)), relief=clamp(1.+(cl-up2)*5.,.45,1.7); float torn=smoothstep(.12,.62,k.a*.8+(cl-.42)*1.1+(fi-.42)*.55), powder=smoothstep(.35,.95,x);
          float a=(1.-pow(1.-k.a,2.6))*mix(1.,torn,.35+.5*powder)*(.78+cl*.40)*smoothstep(0.,.05,d.y); occ=clamp(a,0.,.94);
          // Pale rock that turns to dull powder outwards; energy is left where the ring is close to the planet.
          vec3 rc=mix(vec3(.40,.54,.66),vec3(.26,.27,.29),powder)*(.30+.80*k.r)*(.30+.80*cl+.40*(fi-.4))*relief*.62; rc+=vec3(.05,.10,.13)*pow(s,3.);
          float vn=pow(1.-abs(2.*fbm3(vec3(cos(an)*r*2.1,r*3.4,sin(an)*r*2.1)+4.)-1.),3.), in1=1.-smoothstep(0.,.60,x), pulse=.8+.2*sin(uTime*.35+an*9.+x*14.); vec3 fl=vec3(.05,.46,.95);
          rc+=(mix(fl,uEnergy,.55)*pow(in1,2.)*(.14+.62*cl*cl+.22*vn)+fl*vn*(.05+.20*in1)*smoothstep(1.,.5,x))*pulse;
          float through=exp(-exp(-h*9.)*1.5); col=mix(col,rc*through+col*(1.-through)+col*.12,occ); pass=1.-occ*(through-.12); col+=vec3(.05,.40,.78)*(exp(-pow(x/.10,2.))*.16+exp(-max(x,0.)*7.)*.05)*step(-.3,x)*through*smoothstep(0.,.10,d.y); }
        // Aurora: the energy that leaks from the planet, hanging in the upper air as folded curtains.
        if(d.y>.02){ vec3 au=vec3(0.); float jit=h31(d*900.); for(int i=0;i<AURORA;i++){ float f=(float(i)+jit)/float(AURORA), hgt=.55+f*.75; vec2 p=d.xz/(d.y+.10)*hgt; p+=vec2(uTime*.010,0.); float on=smoothstep(.38,.70,vnoise(vec3(p*.55+4.,uTime*.02))); if(on<=0.) continue; vec2 wq=vec2(vnoise(vec3(p*.9,uTime*.03)),vnoise(vec3(p*.9+7.,uTime*.03)))-.5; float fold=vnoise(vec3((p+wq*1.1)*vec2(1.0,2.9),uTime*.025+3.)); float sheet=pow(max(1.-abs(2.*fold-1.),0.),9.); if(sheet<.0015) continue; float ray=.55+.45*vnoise(vec3(p*vec2(26.,6.),uTime*.35));
            au+=mix(vec3(.10,.95,.72),mix(vec3(.08,.62,1.),vec3(.30,.26,.85),smoothstep(.5,1.,f)),smoothstep(.0,.45,f))*sheet*ray*on*exp(-f*2.3)*smoothstep(0.,.10,f); }
          col+=au/float(AURORA)*6.2*smoothstep(.03,.24,d.y)*(1.-occ*.45); }
        for(int i=0;i<4;i++){ vec3 rel=d-uLights[i].xyz; float sz=uLights[i].w; vec3 sx=normalize(cross(vec3(0.,1.,0.),uLights[i].xyz)), sy=cross(uLights[i].xyz,sx); vec2 q=vec2(dot(rel,sx),dot(rel,sy))/sz; q=mat2(.86,.5,-.5,.86)*q; q.x*=1.5; float rr=length(q); if(rr>5.||dot(d,uLights[i].xyz)<0.) continue;
          float slow=.85+.15*sin(uTime*.23+float(i)*2.1); float body=exp(-pow((rr-.8)/.62,2.)); float core=exp(-rr*rr*1.4), wide=exp(-rr*rr*.22); col=mix(col,vec3(.028,.070,.100),body*.34); col+=vec3(.05,.34,.42)*(core*.34+wide*.085)*slow; }
        float haze=smoothstep(.16,-.02,d.y); col=mix(col,uFog*1.5+vec3(.16,.10,.06)*pow(s,5.),haze*.9); gl_FragColor=vec4(col,pass*(1.-haze*.9)); }`,
  }))
  soft.frustumCulled = false; softScene.add(soft)
  const sky = new THREE.Mesh(dome, new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTime: shared.uTime, tSoft: { value: half.texture }, uSize, uSouth: { value: south }, uUp: { value: up }, uEast: { value: east } },
    vertexShader: soft.material.vertexShader,
    fragmentShader: /* glsl */`
      ${NOISE}
      uniform sampler2D tSoft; uniform vec2 uSize; uniform vec3 uSouth,uUp,uEast; uniform float uTime; varying vec3 vD;
      vec3 ringDir(float an,float r){ vec3 w=vec3(cos(an)*r,0.,sin(an)*r)-uUp*10.; return normalize(vec3(dot(w,uSouth),dot(w,uUp),-dot(w,uEast))); }
      vec3 stars(vec3 d,float n,float keep){ vec3 p=d*n, c=floor(p), f=fract(p)-.5; vec3 o=(vec3(h31(c+1.),h31(c+2.),h31(c+4.))-.5)*.7; float r=h31(c+7.); float m=step(keep,r)*pow((r-keep)/(1.-keep),5.); float s=exp(-dot(f-o,f-o)*260.); float tw=.75+.25*sin(uTime*(1.5+r*3.)+r*900.); return mix(vec3(.62,.80,1.),vec3(1.,.84,.68),step(.8,h31(c+11.)))*s*(.10+m*3.2)*step(keep,r)*tw; }
      void main(){ vec3 d=normalize(vD); vec4 back=texture2D(tSoft,gl_FragCoord.xy/uSize); vec3 col=vec3(0.);
        float milk=exp(-pow(dot(d,normalize(vec3(.78,.42,.46)))/.15,2.))*.5;
        col+=(stars(d,64.,.88)+stars(d,130.,.80)*.35+stars(d,250.,.62)*(.06+.35*milk))*smoothstep(.03,.42,d.y)*back.a;
        // Meteors: each one ends in a flash on the ring instead of reaching the ground.
        for(int i=0;i<4;i++){ float fi=float(i); float cyc=uTime/(5.2+fi*1.3)+fi*.37; float id=floor(cyc), f=fract(cyc); float an=(h21(vec2(id,fi))-.5)*1.5, r=15.+h21(vec2(id,fi+9.))*8.5;
          vec3 e=ringDir(an,r); vec3 b=normalize(e+vec3((h21(vec2(id,fi+3.))-.3)*.6,.42,.12)); float k=clamp(f/.42,0.,1.); vec3 hd=normalize(mix(b,e,k)); vec3 ax=normalize(b-e); vec3 rel=d-hd; float al=dot(rel,ax), pr=length(rel-ax*al);
          float on=step(f,.42)*smoothstep(0.,.06,f); float wid=.0011+max(al,0.)*.010; float trail=exp(-pow(pr/wid,2.))*smoothstep(.24,0.,al)*step(-.003,al);
          col+=vec3(1.5,1.35,1.2)*trail*on; float bl=max(f-.42,0.); float fd=length(d-e); col+=(vec3(1.,1.05,1.1)*exp(-fd*fd*22000.)+vec3(.10,.45,.6)*(exp(-pow((fd-bl*.07)/.004,2.))*.35+exp(-fd*fd*1500.)*.28))*exp(-bl*9.)*step(.42,f); }
        gl_FragColor=vec4(back.rgb+col,1.); }`,
  }))
  /** Computes the soft part of the sky; call before the scene is drawn into a target of this size. */
  const prepare = (renderer: THREE.WebGLRenderer, camera: THREE.Camera, width: number, height: number) => {
    uSize.value.set(width, height)
    if (half.width !== width >> 1 || half.height !== height >> 1) half.setSize(width >> 1, height >> 1)
    renderer.setRenderTarget(half); renderer.render(softScene, camera)
  }
  // Drawn after the terrain, so nothing is computed where the hills cover it.
  sky.renderOrder = 1; sky.frustumCulled = false
  scene.add(sky)

  // The air in front of the ring: scattering that thickens towards the horizon, and thin high cloud.
  const veil = new THREE.Mesh(new THREE.SphereGeometry(105, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, transparent: true, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime },
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); }',
    fragmentShader: /* glsl */`${NOISE} uniform float uTime; varying vec3 vD;
      void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec2 q=d.xz/(h+.16); vec3 p=vec3(q*vec2(.55,1.25)+uTime*.006,uTime*.012); float n=fbm3(p*1.4+fbm3(p*2.3)*1.3); float cloud=smoothstep(.50,.86,n)*smoothstep(.02,.16,h)*smoothstep(1.1,.35,h);
        float a=clamp(.24+.55*exp(-h*6.5),0.,.8)*smoothstep(-.02,.06,d.y); vec3 c=mix(vec3(.018,.050,.082),vec3(.055,.135,.185),exp(-h*5.)); c=mix(c,vec3(.12,.19,.235),cloud*.8); a=max(a,cloud*.42); gl_FragColor=vec4(c,a); }`,
  }))
  veil.renderOrder = 2; veil.frustumCulled = false
  scene.add(veil)

  const update = (time: number) => {
    nearFire.intensity = 0.16 * (0.82 + 0.18 * Math.sin(time * 11) * Math.sin(time * 6.1))
    fireLight.intensity = 1.5 * (0.85 + 0.15 * Math.sin(time * 9) * Math.sin(time * 5.7))
  }
  const eye = new THREE.Vector3(STAND.x, heightAt(STAND.x, STAND.z) + 0.075, STAND.z)
  return { scene, update, prepare, dispose: () => { half.dispose(); skyRing.dispose(); soft.material.dispose() }, eye, uPixel, stoneAt }
}
