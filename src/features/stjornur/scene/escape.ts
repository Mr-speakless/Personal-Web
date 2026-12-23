import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { chapters } from '../chapters'
import { NOISE } from './glsl'
import { rockMaterial } from './rocks'
import type { Shared } from './planet'

const { smoothstep } = THREE.MathUtils

/** Path of one rock: thrown up through the air, slowed by it, then coasting outwards ever more slowly. */
const FLIGHT = /* glsl */`vec3 flight(float a,vec4 s,vec3 n,vec3 t,vec3 b){ a=max(a,0.); float ph=s.x*6.2832, wide=.10+s.y*.62; vec3 d=normalize(n+(t*cos(ph)+b*sin(ph))*wide); float v=.62+s.z*1.05; float far=(1.-exp(-a*1.3))*.62+(1.-exp(-a*.15))*1.6; return n*10.02+d*v*far+b*s.w*.05*a; }`

/**
 * One eruption: rocks leave the crater glowing, drag smoke up through the atmosphere, cool down and coast
 * into space. Rock 0 is the one the camera follows. It is thrown out with the rest, burns and smokes like
 * the rest, and a loose crowd of the others keeps it company on the way to the orbit (`p`, 0–1).
 */
export function createEscape(shared: Shared, geometries: THREE.BufferGeometry[], rock: THREE.Texture, lowPower: boolean) {
  const group = new THREE.Group(), count = lowPower ? 48 : 126
  const n = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(1, 0, 0), b = new THREE.Vector3(0, 0, 1)
  let seed = 77, start = -99
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const seeds = Array.from({ length: count }, () => new THREE.Vector4(rand(), rand(), rand(), rand() - 0.5))
  seeds[0].set(0.52, 0.06, 0.62, 0.05)
  // Share of the way to the orbit that each rock goes: the first ones stay around rock 0.
  const follow = seeds.map((e, i) => i === 0 ? 1 : i < count * 0.4 ? 0.93 + rand() * 0.13 : 0.15 + e.x * 0.8)
  // A few large ones, many small ones.
  const sizes = seeds.map((_, i) => i === 0 ? world.flight.size : i < 11 ? 0.045 + rand() * 0.045 : 0.008 + rand() ** 2.4 * 0.036)
  const axes = seeds.map(() => new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize())
  const { material, uniforms } = rockMaterial({ rock, ore: 0.6, heat: 1 })
  const meshes = geometries.slice(0, 3).map((g) => { const mesh = new THREE.InstancedMesh(g, material, Math.ceil(count / 3)); mesh.frustumCulled = false; group.add(mesh); return mesh })

  const ribbon = new THREE.InstancedBufferGeometry(), segments = 28, p: number[] = [], index: number[] = []
  for (let i = 0; i <= segments; i++) p.push(i / segments, -1, 0, i / segments, 1, 0)
  for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  ribbon.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ribbon.setIndex(index)
  ribbon.setAttribute('seed', new THREE.InstancedBufferAttribute(new Float32Array(seeds.flatMap((s) => s.toArray())), 4))
  ribbon.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(sizes), 1))
  ribbon.setAttribute('follow', new THREE.InstancedBufferAttribute(new Float32Array(follow), 1))
  ribbon.instanceCount = count
  const uAge = { value: 0 }, uShift = { value: new THREE.Vector3() }
  const trails = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uAge, uShift, uN: { value: n }, uT: { value: t }, uB: { value: b }, uTime: shared.uTime, uSun: shared.uSun },
    vertexShader: /* glsl */`${FLIGHT} attribute vec4 seed; attribute float size; attribute float follow; uniform float uAge; uniform vec3 uShift; uniform vec3 uN,uT,uB; varying vec4 vQ; varying float vS;
      void main(){ float k=position.x; float born=uAge-seed.y*.35; float a=born*(1.-k)-.02; vec3 c=flight(a,seed,uN,uT,uB), e=flight(a+.02,seed,uN,uT,uB)-c; c+=uShift*follow*pow(1.-k,3.); vec3 side=normalize(cross(e+uN*1e-4,cameraPosition-c)); float w=(size*.55+.012)*(1.-k*.35)+min(born,5.)*.022*sqrt(k);
        vQ=vec4(k,position.y,length(c)-10.,step(0.,born)); vS=seed.x*40.; gl_Position=projectionMatrix*viewMatrix*vec4(c+side*position.y*w,1.); }`,
    fragmentShader: /* glsl */`${NOISE} uniform float uAge,uTime; varying vec4 vQ; varying float vS;
      void main(){ float k=vQ.x; float n=fbm(vec3(vQ.y*1.1,vQ.z*4.5-uTime*.12,vS)); float body=pow(max(1.-abs(vQ.y+(n-.5)*1.1*k),0.),1.7); float air=exp(-max(vQ.z,0.)*1.35); float hot=exp(-uAge*1.05);
        float smoke=body*smoothstep(1.,.80,k)*smoothstep(0.,.05,k)*smoothstep(.30,.66,n)*air*exp(-uAge*.24)*.85*vQ.w; float fire=body*pow(1.-k,9.)*hot*air*vQ.w; vec3 c=vec3(.34,.40,.46)*smoke+vec3(4.2,1.35,.30)*fire*(.4+n); gl_FragColor=vec4(c,clamp(smoke+fire*.4,0.,1.)); }`,
  }))
  trails.frustumCulled = false; trails.renderOrder = 4
  group.add(trails)

  const at = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m = new THREE.Matrix4(), d = new THREE.Vector3(), shift = uShift.value
  const from = new THREE.Vector3(...(chapters.find((c) => c.id === 'escape')?.site ?? [0, 1, 0])).normalize(), turn = new THREE.Quaternion().setFromUnitVectors(from, new THREE.Vector3(0.34, 0.16, 0.93).normalize()), still = new THREE.Quaternion()
  /** Way from the end of the climb to the orbit, added to where the eruption has carried the rocks. */
  const travel = (p: number) => shift.copy(from).applyQuaternion(q.copy(still).slerp(turn, smoothstep(p, 0, 1))).multiplyScalar(11 + 7 * p ** 1.6).addScaledVector(from, -11)
  const place = (i: number, age: number, out: THREE.Vector3) => {
    const e = seeds[i], a = Math.max(age - e.y * 0.35, 0), ph = e.x * 6.2832, wide = 0.1 + e.y * 0.62, far = ((1 - Math.exp(-a * 1.3)) * 0.62 + (1 - Math.exp(-a * 0.15)) * 1.6) * (0.62 + e.z * 1.05)
    d.copy(n).addScaledVector(t, Math.cos(ph) * wide).addScaledVector(b, Math.sin(ph) * wide).normalize()
    return out.copy(n).multiplyScalar(10.02).addScaledVector(d, far).addScaledVector(b, e.w * 0.05 * a).addScaledVector(shift, follow[i])
  }
  const begin = (site: THREE.Vector3, time: number) => {
    start = time; n.copy(site).normalize(); t.crossVectors(n, d.set(0.13, 1, 0.21)).normalize(); b.crossVectors(n, t)
  }
  /** Where the followed rock is now. */
  const rockAt = new THREE.Vector3()
  const update = (time: number, show: number, p: number, eye: THREE.Vector3) => {
    const age = time - start
    group.visible = show > 0.01
    if (!group.visible) return
    travel(p); place(0, age, rockAt)
    uAge.value = age; uniforms.uHeat.value = Math.exp(-age * 0.62)
    seeds.forEach((e, i) => {
      place(i, age, at)
      // Nothing may block the view of the camera that flies in the middle of them.
      const clear = i ? smoothstep(at.distanceTo(eye), 0.25, 0.75) : 1
      meshes[i % 3].setMatrixAt(Math.floor(i / 3), m.compose(at, q.setFromAxisAngle(axes[i], time * (i ? 0.25 + e.z * 0.9 : 0.2)), s.setScalar(sizes[i] * smoothstep(age - e.y * 0.35, 0, 0.25) * clear * show)))
    })
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
  return { group, begin, update, rockAt, age: (time: number) => time - start }
}
