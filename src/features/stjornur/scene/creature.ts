import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { NOISE } from './glsl'
import { rockMaterial } from './rocks'
import type { Shared } from './planet'

export type CreatureTextures = Record<'spines' | 'crust' | 'flash' | 'teeth' | 'innercrust', { color: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture; emissive?: THREE.Texture }>
type Parts = Record<string, THREE.BufferGeometry>
type LayerName = 'Spines' | 'Crust' | 'Flash' | 'InnerCrustA' | 'InnerCrustB' | 'TeethPlate'

const LAYERS: LayerName[] = ['Spines', 'Crust', 'Flash', 'InnerCrustA', 'TeethPlate', 'InnerCrustB']

/** Materials follow the Blender file: Substance base/normal/roughness maps, emissive flash and teeth. */
function createMaterials(textures: CreatureTextures, time: { value: number }) {
  const uFlare = { value: 0 }, uPower = { value: 1 }
  const std = (key: keyof CreatureTextures, extra: THREE.MeshStandardMaterialParameters) => {
    const t = textures[key]
    return new THREE.MeshStandardMaterial({ map: t.color, normalMap: t.normal, roughnessMap: t.rough, roughness: 1, metalness: 0, ...extra })
  }
  const spines = std('spines', { metalness: 0.55, roughness: 0.82, envMapIntensity: 2.1, side: THREE.DoubleSide })
  // The baked map is very dark; lift it so the shells read as gun-metal like the prologue renders.
  spines.color.setRGB(3.9, 3.9, 4.1)
  spines.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uTime: time, uFlare })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime,uFlare;')
      // The stings breathe in a slow travelling wave and bristle while the creature feeds.
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
        { float r=length(position.yz), a=atan(position.z,position.y); float tip=smoothstep(.80,1.,r); float wave=.5+.5*sin(a*3.-uTime*1.1+position.x*5.);
          transformed.yz*=1.+tip*(.02*wave+uFlare*(.055+.045*sin(a*9.+uTime*7.))); transformed.x*=1.+tip*uFlare*.10; }`)
  }
  const crust = std('crust', { color: 0x8fa3b8, metalness: 0.35, emissive: 0x0b4b4d, emissiveIntensity: 0.25 })
  const inner = std('innercrust', { color: 0xa9c4cc, metalness: 0.15, emissive: 0x1f8f8c, emissiveIntensity: 0.22 })
  const energy = (key: 'flash' | 'teeth', strength: number, flow: number) => {
    const m = std(key, { emissiveMap: textures[key].emissive, emissive: new THREE.Color(world.energy), emissiveIntensity: strength })
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uTime: time, uPower })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vObj; uniform float uTime,uPower;`)
        .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
          { float a=atan(vObj.z,vObj.y); vec3 q=vec3(cos(a)*3.,sin(a)*3.,vObj.x*7.+length(vObj.yz)*5.); float n=fbm(q*1.5+vec3(0.,0.,-uTime*${flow.toFixed(2)})); float f=pow(1.-abs(2.*n-1.),3.);
            totalEmissiveRadiance*=.25+1.9*f; totalEmissiveRadiance+=emissive*(${key === 'teeth' ? '.4+1.3*f' : '.015+1.25*f*f*f'}); totalEmissiveRadiance=mix(totalEmissiveRadiance,vec3(dot(totalEmissiveRadiance,vec3(.5))),smoothstep(2.5,9.,totalEmissiveRadiance.g)*.45)*uPower; }`)
    }
    m.customProgramCacheKey = () => `energy-${key}`
    return m
  }
  const flash = energy('flash', world.creature.flashGlow, 0.9), teeth = energy('teeth', world.creature.teethGlow, 1.6)
  const byLayer: Record<LayerName, THREE.Material> = { Spines: spines, Crust: crust, Flash: flash, InnerCrustA: inner, InnerCrustB: inner, TeethPlate: teeth }
  return { byLayer, uFlare, uPower }
}

const glowMaterial = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  uniforms: { uA: { value: 1 }, uC: { value: new THREE.Color(world.energy) } },
  vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*m; }',
  fragmentShader: 'varying vec2 q; uniform float uA; uniform vec3 uC; void main(){ float d=length(q); float g=pow(max(1.-d,0.),2.4)*.13; gl_FragColor=vec4(uC*g*uA,1.); }',
})

/** Fall towards the hole in the creature's own space (hole axis = x): 0 far away, 1 at the wall, then round it. */
const PATH = /* glsl */`vec3 pathAt(float t){ float f=clamp(t,0.,1.), g=max(t-1.,0.); float x=-.10-3.3*(1.-f*f*(3.-2.*f))+g*.12, r=mix(1.05,.405,smoothstep(.05,1.,f)), a=2.3+.5*f+3.4*f*f*f+g*10.7; return vec3(x,cos(a)*r,sin(a)*r); }`
const pathPoint = (t: number, out: THREE.Vector3) => { const f = Math.min(t, 1), s = (f - 0.05) / 0.95, r = 1.05 - 0.645 * (s * s * (3 - 2 * s)), a = 2.3 + 0.5 * f + 3.4 * f ** 3; return out.set(-0.1 - 3.3 * (1 - f * f * (3 - 2 * f)), Math.cos(a) * r, Math.sin(a) * r) }

/** The featured Stjörnur: six layers from the Blender file, plus the matter spiralling through it. */
export function createHero(parts: Parts, textures: CreatureTextures, shared: Shared, rockTextures: { color: THREE.Texture; normal: THREE.Texture; rock: THREE.Texture }, lowPower: boolean) {
  const root = new THREE.Group()
  root.scale.setScalar(world.creature.scale)
  const { byLayer, uFlare, uPower } = createMaterials(textures, shared.uTime)
  const layers = {} as Record<LayerName, THREE.Mesh>
  for (const name of LAYERS) {
    const mesh = new THREE.Mesh(parts[name], byLayer[name])
    mesh.castShadow = name === 'Spines' || name === 'Crust'
    mesh.receiveShadow = true
    layers[name] = mesh
    root.add(mesh)
  }
  const reach = world.creature.scale / 1.15, dim = Math.pow(reach, 1.8)
  const light = new THREE.PointLight(world.energy, 5 * dim, 7 * reach, 1.8)
  root.add(light)
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), glowMaterial())
  halo.scale.setScalar(3.1); halo.renderOrder = 4
  root.add(halo)

  // Devouring: one ore rock falls in. Every vertex runs along the same path a little earlier or later
  // than the centre, so the side that is closer falls faster: the rock is drawn out by the tide itself.
  const uFall = { value: 0 }, uPixel = { value: 1 }, uShow = { value: 0 }, uHeat = { value: 0 }
  const tide = (material: THREE.MeshStandardMaterial, pieces: boolean) => {
    const base = material.onBeforeCompile
    material.onBeforeCompile = (shader, r) => {
      base.call(material, shader, r)
      shader.uniforms.uFall = uFall
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${PATH}\nuniform float uFall; varying float vTe; ${pieces ? 'attribute vec4 piece;' : ''}
        vec3 place(vec3 o,float t,float squeeze){ vec3 c=pathAt(t), T=normalize(pathAt(t+.01)-pathAt(t-.01)), N=vec3(0.,c.yz); N=normalize(N-T*dot(N,T)); return c+(N*o.y+cross(T,N)*o.z)*squeeze; }
        ${pieces ? '' : /* glsl */`vec3 tidal(vec3 p){ float g=1.3*min(uFall,.6)+.4, c=cos(g), s=sin(g); vec3 o=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)*.42; float w=smoothstep(.16,.42,uFall); float te=uFall+o.x*(.30+1.05*smoothstep(.35,1.05,uFall)); vTe=te;
          vec3 soft=place(o,max(te,0.),mix(1.,.24,smoothstep(.4,1.1,te))); return mix(pathAt(uFall)+o,soft,w); }`}`)
        .replace('#include <beginnormal_vertex>', pieces ? /* glsl */`float pt=piece.x*6.+uFall*(5.+piece.y*9.); mat3 pr=mat3(cos(pt),0.,-sin(pt),0.,1.,0.,sin(pt),0.,cos(pt)); vec3 objectNormal=pr*normal;` : /* glsl */`vec3 ta=normalize(cross(normal,vec3(.31,.9,.2))), tb=cross(normal,ta); vec3 p0=tidal(position); vec3 objectNormal=normalize(cross(tidal(position+ta*.02)-p0,tidal(position+tb*.02)-p0)); if(dot(cross(ta,tb),normal)<0.) objectNormal=-objectNormal;`)
        .replace('#include <begin_vertex>', pieces ? /* glsl */`vec3 transformed; vObj=position+piece.xyz*7.; vObjN=normal; { // Gravel that was too hard to grind leaves in an opening cone.
            float age=(uFall-(.98+piece.y*.72))/.66, k=clamp(age,0.,1.), v=.4+piece.z*.6; vTe=1.+(1.-k)*.5; float a=piece.x*41.+k*(2.8-1.4*k), r=.12+.26*sqrt(piece.w)+(k*k*.75+k*.12)*(.25+piece.w*.75); transformed=vec3(.02+(k*.6+k*k*2.4)*v,cos(a)*r,sin(a)*r)+pr*position*(.014+.050*pow(fract(piece.x*7.+piece.w),4.))*step(0.,age)*step(age,1.)*smoothstep(0.,.08,k)*smoothstep(1.,.75,k); }`
          : 'vec3 transformed=p0; vObj=position; vObjN=normal;')
      const a = shader.fragmentShader.indexOf('if(uErode>0.){'), b = shader.fragmentShader.indexOf('burn=smoothstep(th+.075,th,k); }') + 'burn=smoothstep(th+.075,th,k); }'.length
      shader.fragmentShader = (shader.fragmentShader.slice(0, a) + (pieces ? 'burn=smoothstep(1.,1.5,vTe)*.5;' : /* glsl */`{ // One solid body all the way in. Only at the wall is it ground down, from the leading end backwards.
          float wear=smoothstep(.98,1.42,vTe), th=mix(.0,.95,wear); if(er<th) discard; burn=smoothstep(.09,.0,er-th)*step(.02,wear)*.9+smoothstep(.80,1.1,vTe)*smoothstep(.93,.99,1.-abs(2.*er-1.))*.35; }`) + shader.fragmentShader.slice(b)).replace('uniform sampler2D tRock;', 'uniform sampler2D tRock; varying float vTe;')
    }
    material.customProgramCacheKey = () => `tide-${pieces}`
    material.side = THREE.DoubleSide
    return material
  }
  const rock = new THREE.Mesh(parts.Hero, tide(rockMaterial({ map: rockTextures.color, normalMap: rockTextures.normal, ore: 1 }).material, false))
  const crumbs = new THREE.InstancedBufferGeometry(), crumbCount = lowPower ? 90 : 260
  crumbs.index = parts.Lod2.index
  for (const name of ['position', 'normal', 'uv']) if (parts.Lod2.getAttribute(name)) crumbs.setAttribute(name, parts.Lod2.getAttribute(name))
  crumbs.setAttribute('piece', new THREE.InstancedBufferAttribute(Float32Array.from({ length: crumbCount * 4 }, () => Math.random()), 4))
  crumbs.instanceCount = crumbCount
  const pieces = new THREE.Mesh(crumbs, tide(rockMaterial({ rock: rockTextures.rock, ore: 0.6 }).material, true))
  for (const m of [rock, pieces]) { m.frustumCulled = false; m.receiveShadow = true; root.add(m) }
  const flowing = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending } as const
  const flow = { uTime: shared.uTime, uEnergy: shared.uEnergy, uHeat, uShow }
  // A whirlpool of energy fills the hole, brighter on the side that turns towards the viewer.
  const whirl = new THREE.Mesh(new THREE.RingGeometry(0.03, 0.47, 96, 12), new THREE.ShaderMaterial({ ...flowing, uniforms: flow,
    vertexShader: 'varying vec2 vQ; varying vec3 vP; void main(){ vQ=position.xy; float r=length(position.xy); vec3 p=vec3(position.z,position.x,position.y); p.x-=.34*pow(max(1.-r/.47,0.),2.); vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
    fragmentShader: /* glsl */`${NOISE} varying vec2 vQ; varying vec3 vP; uniform float uTime,uHeat; uniform vec3 uEnergy;
      void main(){ float r=length(vQ)/.47, a=atan(vQ.y,vQ.x); float s=a+log(r+.03)*2.6+uTime*(1.5+uHeat*2.); vec3 q=vec3(cos(s)*1.6,sin(s)*1.6,r*3.5-uTime*.5); float n=fbm(q*1.7), f=pow(1.-abs(2.*fbm(q*2.6+n)-1.),4.);
        float body=smoothstep(.30,.72,r)*smoothstep(1.,.86,r); float beam=.55+.75*pow(.5+.5*sin(a+.8),2.); vec3 c=mix(vec3(.02,.26,.44),uEnergy*1.6,n)*(.16+f*1.5)+vec3(1.1,1.4,1.5)*f*f*smoothstep(.55,1.,r); gl_FragColor=vec4(c*body*beam*(.10+uHeat*.26),1.); }` }))
  whirl.renderOrder = 5
  root.add(whirl)

  // Fine dust: a thin trail shed by the falling rock, and the plume that leaves on the other side.
  const count = lowPower ? 2200 : 6500
  const seeds = Float32Array.from({ length: count * 4 }, () => Math.random())
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
  geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
  const dust = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uFall, uPixel, uShow, uTime: shared.uTime, uEnergy: shared.uEnergy },
    vertexShader: /* glsl */`${NOISE} ${PATH} attribute vec4 seed; uniform float uFall,uPixel,uShow,uTime; varying vec4 vC; varying float vS; uniform vec3 uEnergy;
      void main(){ vec3 p; float A, s; vec3 c; float puff=step(.965,seed.x);
        if(seed.y<.3&&puff<.5){ float te=uFall-.55+seed.x*.9; p=pathAt(max(te,0.))+(seed.zwx-.5)*vec3(.3,.26,.26)*seed.w; A=smoothstep(.4,.8,te)*smoothstep(1.45,1.1,te)*.30; s=.006; c=mix(vec3(.30,.38,.44),uEnergy,smoothstep(.8,1.2,te)*.7); }
        else { float age=(uFall-(.95+seed.y*.75))/.62; float k=clamp(age,0.,1.), v=.35+seed.z*.65; float x=.03+(k*.55+k*k*2.3)*v; float r=.36*sqrt(seed.w)+.05+(k*k*.85+k*.1)*(.25+seed.w*.75); float a=seed.x*77.+k*(3.4-1.8*k); p=vec3(x,cos(a)*r,sin(a)*r);
          p+=(vec3(vnoise(p*2.3+uTime*.1),vnoise(p*2.3+9.),vnoise(p*2.3+17.))-.5)*k*.6; A=step(0.,age)*step(age,1.)*smoothstep(0.,.10,k)*(1.-k); s=mix(.006+.008*seed.z,.18+k*.60,puff); A*=mix(1.,.07,puff); c=mix(uEnergy*.9,vec3(.44,.58,.66),smoothstep(.0,.30,k)); }
        vec4 mv=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vS=puff; gl_PointSize=A>0.?clamp(s*length(modelMatrix[0].xyz)*1203./-mv.z,1.1,260.)*uPixel:0.; vC=vec4(c,A*uShow); }`,
    fragmentShader: 'varying vec4 vC; varying float vS; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=vC.a*mix(smoothstep(1.,.3,d),pow(max(1.-d,0.),1.6),vS); gl_FragColor=vec4(vC.rgb*a,a*.6); }',
  }))
  dust.frustumCulled = false; dust.renderOrder = 6
  root.add(dust)

  let feed = -1
  const facing = new THREE.Vector3(), k = world.creature.scale
  /** `arrival` 0–1 brings the creature in from deep space; `feeding` 0–1 is the devouring chapter. */
  const update = (time: number, dt: number, arrival: number, feeding: number) => {
    root.visible = arrival > 0.001
    const e = 1 - Math.pow(1 - arrival, 2.4)
    root.position.set(...world.creature.position).add(facing.set(9, 5, -26).multiplyScalar(1 - e))
    root.rotation.set(Math.sin(time * 0.17) * 0.03 + (1 - e) * 0.7, world.creature.yaw + (1 - e) * 1.6, Math.sin(time * 0.13) * 0.035)
    if (feed >= 0) { feed += dt / world.devourCycle; if (feed > 1.12) feed = -1 }
    if (feed < 0 && feeding > 0.6) feed = 0
    // Reduced motion: time stands still, so show the moment the rock is drawn out.
    if (dt === 0 && feed >= 0) feed = 0.34
    const grind = feed < 0 ? 0 : THREE.MathUtils.smoothstep(feed, 0.3, 0.52) * (1 - THREE.MathUtils.smoothstep(feed, 0.74, 0.95))
    uFlare.value += (grind - uFlare.value) * Math.min(1, dt * 3)
    uHeat.value = uFlare.value * THREE.MathUtils.smoothstep(feeding, 0, 0.5)
    uPower.value = 1 - uFlare.value * 0.25
    light.intensity = (5 - uFlare.value * 3.4) * dim
    ;(halo.material as THREE.ShaderMaterial).uniforms.uA.value = 1 - uFlare.value * 0.35
    for (const name of LAYERS) layers[name].rotation.x += dt * (name === 'Spines' || name === 'Crust' ? world.creature.shellSpin : world.creature.innerSpin * (1 + uFlare.value * 1.2))
    uFall.value = 0.1 + Math.max(feed, 0) * 1.75
    uShow.value = THREE.MathUtils.smoothstep(feeding, 0, 0.5) * (feed < 0 ? 0 : 1)
    rock.visible = pieces.visible = feed >= 0 && feeding > 0.02
  }
  /** World position of the named point on the creature, on the side that faces the camera. */
  const point = (name: 'core' | 'bend' | 'mouth' | 'exit' | 'prey', camera: THREE.Camera, out: THREE.Vector3) => {
    if (name === 'prey') return root.localToWorld(pathPoint(THREE.MathUtils.clamp(uFall.value, 0.3, 0.62), out))
    if (name === 'exit') return root.localToWorld(out.set(0.75, -0.2, 0.05))
    if (name === 'mouth') return root.localToWorld(out.set(0.2, 0.05, -0.42))
    // On the ring where the light from behind is bent the most.
    if (name === 'bend') return out.set(-0.86, -0.5, 0).multiplyScalar(k * world.lens.radius).applyQuaternion(camera.quaternion).add(root.position)
    facing.set(1, 0, 0).applyQuaternion(camera.quaternion).applyQuaternion(root.quaternion.clone().invert()).setX(0).normalize()
    return root.localToWorld(out.copy(facing).multiplyScalar(-0.44))
  }
  return { root, update, point, uPixel, flare: uFlare, feedNow: () => { feed = 0 }, isFeeding: () => feed >= 0 && feed < 0.8, hasPrey: () => feed > 0.03 && feed < 0.4 }
}

/** The rest of the species, instanced, drifting through the ring. */
export function createHerd(parts: Parts, textures: CreatureTextures, shared: Shared, count: number) {
  const group = new THREE.Group()
  const { byLayer } = createMaterials(textures, shared.uTime)
  const spec: [LayerName, THREE.BufferGeometry][] = [['Spines', parts.SpinesLod], ['Crust', parts.Crust], ['Flash', parts.Flash], ['InnerCrustA', parts.InnerCrustA], ['InnerCrustB', parts.InnerCrustB], ['TeethPlate', parts.TeethPlate]]
  const meshes = spec.map(([name, geometry]) => {
    const mesh = new THREE.InstancedMesh(geometry, byLayer[name], count)
    mesh.frustumCulled = false
    group.add(mesh)
    return { mesh, outer: name === 'Spines' || name === 'Crust' }
  })
  let seed = 23
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const heroAngle = Math.atan2(world.creature.position[2], world.creature.position[0])
  const members = Array.from({ length: count }, (_, i) => {
    // Three neighbours frame the featured creature; the others spread around the ring.
    const near = [[-0.10, 17.4, 0.55, 0.19], [0.09, 20.9, 0.15, 0.25], [0.19, 17.0, 0.7, 0.16]][i]
    const angle = near ? heroAngle + near[0] : heroAngle + 0.7 + ((i - 3 + rand() * 0.7) / (count - 3)) * (Math.PI * 2 - 1.4)
    return { angle, r: near ? near[1] : 14.6 + rand() * 9.6, y: near ? near[2] : (rand() < 0.5 ? -1 : 1) * (0.35 + rand() * 0.5), s: near ? near[3] : 0.13 + rand() ** 2 * 0.15, yaw: (rand() - 0.5) * 1.5, tilt: (rand() - 0.5) * 1.1, phase: rand() * 6 }
  })
  const glows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color(world.energy) } },
    vertexShader: 'varying vec2 q; varying float vD; void main(){ q=uv*2.-1.; float s=length(instanceMatrix[0].xyz); vec4 m=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.); vD=smoothstep(3.,16.,-m.z); m.xy+=position.xy*s; gl_Position=projectionMatrix*m; }',
    fragmentShader: 'varying vec2 q; varying float vD; uniform vec3 uC; void main(){ float d=length(q); gl_FragColor=vec4(uC*(pow(max(1.-d,0.),2.6)*(.07+.42*vD)),1.); }',
  }), count)
  glows.frustumCulled = false; glows.renderOrder = 4
  group.add(glows)

  const base = new THREE.Matrix4(), spin = new THREE.Matrix4(), out = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3()
  /** `arrival` 0–1: the herd comes in one by one. */
  const update = (time: number, arrival: number) => {
    group.visible = arrival > 0.001
    members.forEach((m, i) => {
      const come = THREE.MathUtils.smoothstep(arrival * 1.6 - ((i * 0.618) % 1) * 0.6, 0, 1), away = Math.pow(1 - come, 2) * 26
      const a = m.angle - time * world.ring.radPerSecond * 0.16 * Math.pow(18 / m.r, 1.5) * (i < 3 ? 0 : 1)
      p.set(Math.cos(a) * (m.r + away), m.y + Math.sin(time * 0.25 + m.phase) * 0.06 + away * 0.35 * Math.sin(m.phase * 3), Math.sin(a) * (m.r + away))
      q.setFromEuler(e.set(0, -a + Math.PI / 2 + m.yaw, m.tilt, 'YXZ'))
      base.compose(p, q, s.setScalar(m.s * Math.min(1, come * 4)))
      for (const part of meshes) {
        spin.makeRotationX(part.outer ? time * world.creature.shellSpin + m.phase : time * world.creature.innerSpin + m.phase)
        part.mesh.setMatrixAt(i, out.multiplyMatrices(base, spin))
      }
      glows.setMatrixAt(i, base.compose(p, q, s.setScalar(m.s * 3 * Math.min(1, come * 4))))
    })
    for (const part of meshes) part.mesh.instanceMatrix.needsUpdate = true
    glows.instanceMatrix.needsUpdate = true
  }
  return { group, update, materials: byLayer }
}
