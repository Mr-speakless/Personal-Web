import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { world } from '../../../config/stjornur'
import { chapters, type Anchor } from '../chapters'
import { createHerd, createHero, type CreatureTextures } from './creature'
import { createGround } from './ground'
import { createCorona } from './corona'
import { createMural } from './mural'
import { createPlumes } from './impact'
import { createEscape } from './escape'
import { createPlanet, createSky, IMPACT_SLOTS, type Shared } from './planet'
import { createHaze } from './haze'
import { createRing, ringTexture } from './ring'
import { createRingLook } from './ringLook'
import { createBelt, createDust, createMeteors, createSwarm, rockMaterial } from './rocks'

const BASE = '/assets/stjornur/'
const { smoothstep, clamp, lerp } = THREE.MathUtils
const index = (id: string) => chapters.findIndex((c) => c.id === id)
const GROUND = index('protected'), MURAL = index('mural'), OCEAN = index('ocean'), ESCAPE = index('escape')
/** Walk along the painting: chapter position → place in the picture (0 left edge, 1 right edge). */
const WALK: [number, number][] = [[MURAL - 0.5, 0.12], [MURAL - 0.2, 0.24], [MURAL + 0.3, 0.52], [MURAL + 0.5, 0.60], [OCEAN - 1.15, 0.72], [OCEAN - 0.75, 0.76], [OCEAN - 0.2, 0.88], [OCEAN + 0.5, 0.92]]
/** Layer of the featured creature and its company, drawn after the space around it has been bent. */
const NEAR = 1
/** Light, sparks and dust that belong in front of or inside the haze; drawn after it. */
const LATE = 2
const inPainting = (id: string) => id === 'mural' || id === 'mountain' || id === 'ocean'

export type ScreenPoint = { x: number; y: number; visible: boolean }
export type WorldApi = {
  /** Reads `world.ring` again after its look has been changed. */
  refreshRing: () => void
  /** Continuous chapter position: 2.0 = resting on the third chapter. */
  setProgress: (t: number) => void
  setActive: (active: boolean) => void
  orbit: (dx: number, dy: number) => void
  pointer: (x: number, y: number) => void
  /** Click at normalised device coordinates; returns true when something reacted. */
  pick: (x: number, y: number) => boolean
  dispose: () => void
}
type Options = { phone: boolean; reduced: boolean; onProgress: (ratio: number) => void; onReady: () => void; onPoints: (points: Map<string, ScreenPoint>) => void }

const FINAL = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uExposure: { value: world.post.exposure }, uVignette: { value: world.post.vignette }, uGrain: { value: world.post.grain }, uVeil: { value: 0 }, uDark: { value: 0 }, uAspect: { value: 1 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float uTime,uExposure,uVignette,uGrain,uVeil,uDark,uAspect; varying vec2 vUv;
    vec3 aces(vec3 c){ const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777), b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602); c=a*c; c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081); return clamp(b*c,0.,1.); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){ vec2 q=vUv-.5; float r2=dot(q,q); vec2 ca=q*r2*.0045;
      vec3 c=vec3(texture2D(tDiffuse,vUv+ca).r,texture2D(tDiffuse,vUv).g,texture2D(tDiffuse,vUv-ca).b);
      // Crossing the cloud deck between orbit and ground.
      c=mix(c,vec3(.13,.27,.37)*(1.25-vUv.y*.5),uVeil); c*=1.-uDark;
      c*=uExposure*(1.-uVignette*smoothstep(.12,.62,r2)); c=aces(c*1.05);
      c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));
      c+=(h(vUv*vec2(1920.,1080.)+fract(uTime)*91.)-.5)*uGrain; gl_FragColor=vec4(c,1.); }`,
}

/**
 * The space behind the featured creature. It is heavy, but no black hole: light that passes close by is
 * drawn in slightly and straightens out within a few radii. The displacement stays below the point where
 * the picture would fold over itself, so there is no Einstein ring. The same pass gives the background
 * its depth of field, from the scene's own depth.
 */
const lensShader = (samples: number) => ({
  uniforms: { tScene: { value: null as THREE.Texture | null }, tDepth: { value: null as THREE.Texture | null }, uCentre: { value: new THREE.Vector2(0.5, 0.5) }, uRadius: { value: 0 }, uStrength: { value: 0 }, uAspect: { value: 1 }, uTwist: { value: 0 }, uRipple: { value: 0 }, uTime: { value: 0 }, uBlur: { value: 0 }, uFocus: { value: 1 }, uRange: { value: new THREE.Vector2(0.05, 900) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
  fragmentShader: /* glsl */`uniform sampler2D tScene,tDepth; uniform vec2 uCentre,uRange; uniform float uRadius,uStrength,uAspect,uTwist,uRipple,uTime,uBlur,uFocus; varying vec2 vUv;
    // One invalid pixel would spread over the whole frame in the bloom.
    vec3 clean(vec3 c){ return vec3(c.r>=0.?min(c.r,40.):0.,c.g>=0.?min(c.g,40.):0.,c.b>=0.?min(c.b,40.):0.); }
    vec2 bend(float k){ vec2 d=(vUv-uCentre)*vec2(uAspect,1.); float r=max(length(d),1e-4), x=r/uRadius; float reach=smoothstep(7.,2.2,x); float pull=uStrength*k/(x*x+.5)*reach; float a=uTwist*reach*exp(-x*.8);
      pull+=uRipple*sin(x*7.5+uTime*4.2)*exp(-pow((x-1.7)/1.1,2.)); float c=cos(a), s=sin(a); vec2 uv=uCentre+mat2(c,s,-s,c)*d*(1.-pull)/vec2(uAspect,1.); uv=abs(uv); return 1.-abs(1.-uv); }
    float depth(vec2 uv){ return uRange.x*uRange.y/(uRange.y-texture2D(tDepth,uv).r*(uRange.y-uRange.x)); }
    // Thin lens: the circle of confusion grows with |1 - focus / distance|.
    float coc(float z){ return uBlur*min(max(abs(1.-uFocus/z)-.10,0.)*1.1,2.2); }
    void main(){ vec2 at=vUv; if(uRadius>.001) at=bend(1.); vec3 c;
      if(uBlur<.0004){ if(uRadius>.001) c=vec3(textureLod(tScene,bend(.985),0.).r,textureLod(tScene,at,0.).g,textureLod(tScene,bend(1.015),0.).b); else c=textureLod(tScene,at,0.).rgb; c=clean(c); }
      else { float z0=depth(at), c0=coc(z0); float most=max(c0,uBlur*1.6); vec3 sum=clean(textureLod(tScene,at,0.).rgb)*.35; float total=.35;
        // Each sample reads a mip as wide as the gap to its neighbours, so few samples still give a smooth disc.
        float lod=log2(max(most*float(textureSize(tScene,0).y)*${(1.5 / Math.sqrt(samples)).toFixed(4)},1.));
        for(int i=0;i<${samples};i++){ float r=sqrt((float(i)+.5)/${samples.toFixed(1)})*most, a=float(i)*2.39996; vec2 uv=at+vec2(cos(a)/uAspect,sin(a))*r; float z=depth(uv), k=coc(z); if(z>z0) k=min(k,c0*1.2); float w=smoothstep(r-.0012,r+.0012,k)/max(k*k,1e-6)*uBlur*uBlur; vec3 s=clean(textureLod(tScene,uv,lod).rgb); sum+=s*w; total+=w; }
        c=sum/total; }
      gl_FragColor=vec4(c,1.); }`,
})

/** Lighting reflected by the metallic shells: a dark room with a white sun panel and cyan planet-shine. */
function environment(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0.006, 0.014, 0.022)
  const panel = (color: [number, number, number], size: [number, number], position: [number, number, number]) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(...size), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color), side: THREE.DoubleSide }))
    mesh.position.set(...position); mesh.lookAt(0, 0, 0); scene.add(mesh)
  }
  panel([9, 10, 11], [5, 3], [-9, 5, 4]); panel([0.35, 1.0, 1.25], [14, 7], [-3, -2, -10]); panel([0.10, 0.34, 0.42], [16, 8], [4, 9, 2]); panel([0.9, 1.5, 1.7], [1.2, 9], [9, 1, 5])
  const pmrem = new THREE.PMREMGenerator(renderer)
  const target = pmrem.fromScene(scene, 0.035)
  scene.traverse((o) => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } })
  pmrem.dispose()
  return target
}

export async function createWorld(host: HTMLElement, options: Options): Promise<WorldApi> {
  const { phone, reduced } = options
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
  let ratio = Math.min(window.devicePixelRatio || 1, phone ? world.maxPixelRatio.phone : world.maxPixelRatio.desktop)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  host.appendChild(renderer.domElement)

  // ── Assets ──
  const manager = new THREE.LoadingManager()
  manager.onProgress = (_, loaded, total) => options.onProgress(loaded / total)
  const textureLoader = new THREE.TextureLoader(manager), gltf = new GLTFLoader(manager)
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
  const textures: THREE.Texture[] = []
  const load = async (name: string, kind: 'srgb' | 'data', setup?: (t: THREE.Texture) => void) => {
    const t = await textureLoader.loadAsync(`${BASE}${name}.webp`)
    t.colorSpace = kind === 'srgb' ? THREE.SRGBColorSpace : THREE.NoColorSpace
    t.anisotropy = anisotropy
    setup?.(t); textures.push(t)
    return t
  }
  const repeat = (t: THREE.Texture) => { t.wrapS = t.wrapT = THREE.RepeatWrapping }
  const model = (t: THREE.Texture) => { t.flipY = false; repeat(t) }
  const wrapX = (t: THREE.Texture) => { t.wrapS = THREE.RepeatWrapping }
  const size = phone ? '-sm' : ''
  const set = async (key: string, emissive = false) => {
    const [color, normal, rough, glow] = await Promise.all([load(`${key}-color`, 'srgb', model), load(`${key}-normal`, 'data', model), load(`${key}-rough`, 'data', model), emissive ? load(`${key}-emissive`, 'srgb', model) : undefined])
    return { color, normal, rough, emissive: glow }
  }
  // The planet's shaders decode sRGB themselves, so its colour map is loaded as data.
  const [creatureFile, asteroidFile, plantFile, pColor, pNormal, pData, clouds, surface, rock, aColor, aNormal, gColor, gNormal, gData, gas, fresco, spines, crust, flash, teeth, innercrust] = await Promise.all([
    gltf.loadAsync(`${BASE}creature.glb`), gltf.loadAsync(`${BASE}asteroids.glb`), gltf.loadAsync(`${BASE}plants.glb`),
    load(`planet-color${size}`, 'data', wrapX), load(`planet-normal${size}`, 'data', wrapX), load('planet-data', 'data', wrapX), load(`clouds${size}`, 'data', wrapX), load('surface', 'data', repeat),
    load('rock', 'data', repeat), load('asteroid-color', 'srgb', model), load('asteroid-normal', 'data', model),
    load('ground-color', 'srgb'), load('ground-normal', 'data'), load('ground-data', 'data'), load('gas', 'data'), load(`fresco${size}`, 'data'),
    set('spines'), set('crust'), set('flash', true), set('teeth', true), set('innercrust'),
  ])
  // The rock photo does not tile; mirroring hides its seams.
  rock.wrapS = rock.wrapT = THREE.MirroredRepeatWrapping
  const parts: Record<string, THREE.BufferGeometry> = {}
  for (const file of [creatureFile, asteroidFile]) file.scene.traverse((o) => { if (o instanceof THREE.Mesh) parts[o.name] = o.geometry })
  const creatureTextures: CreatureTextures = { spines, crust, flash, teeth, innercrust }
  const rocks = [1, 2, 3, 4, 5, 6].map((i) => parts[`Rock${i}`]), lods = [1, 2, 3, 4, 5, 6].map((i) => parts[`Lod${i}`])

  // ── Space ──
  const far = () => new THREE.Vector4(0, 1, 0, -999)
  const ringLook = createRingLook()
  const shared: Shared = {
    ...ringLook.uniforms,
    uTime: { value: 0 }, uSun: { value: new THREE.Vector3(...world.sun.direction).normalize() }, uRing: { value: ringTexture() }, uRingR: { value: new THREE.Vector2(world.ring.inner, world.ring.outer) },
    uImpacts: { value: Array.from({ length: IMPACT_SLOTS }, far) }, uRingHits: { value: Array.from({ length: IMPACT_SLOTS }, far) }, uEnergy: { value: new THREE.Color(world.energy) }, uGrow: { value: 0 },
  }
  const env = environment(renderer)
  const space = new THREE.Scene()
  const sky = createSky(renderer, phone ? 2500 : 6000)
  space.background = sky.texture
  space.environment = env.texture
  const planet = createPlanet(shared, { color: pColor, normal: pNormal, data: pData, clouds, surface })
  const corona = createCorona(shared, gas, phone)
  const ring = createRing(shared, phone ? world.ring.layers.phone : world.ring.layers.desktop), haze = createHaze(shared, phone ? world.ring.haze.steps.phone : world.ring.haze.steps.desktop)
  const swarm = createSwarm(shared, lods, rock, phone ? world.swarm.phone : world.swarm.desktop)
  const belt = createBelt(shared, lods, rock, phone ? world.ringRocks.phone : world.ringRocks.desktop)
  const dust = createDust(shared, belt, phone ? world.dust.phone : world.dust.desktop)
  const meteors = createMeteors(shared, rocks, rock, phone)
  const plumes = createPlumes(shared, phone)
  const escape = createEscape(shared, rocks, rock, phone), crater = new THREE.Vector3(...(chapters[ESCAPE].site ?? [0, 1, 0])).normalize().multiplyScalar(10)
  const hero = createHero(parts, creatureTextures, shared, { color: aColor, normal: aNormal, rock }, phone)
  const herd = createHerd(parts, creatureTextures, shared, phone ? world.creature.herd.phone : world.creature.herd.desktop)
  for (const m of Object.values(herd.materials)) (m as THREE.MeshStandardMaterial).fog = false
  space.add(sky.stars, planet.group, corona.group, plumes.group, escape.group, ring.group, swarm.group, belt.group, dust.points, meteors.group, hero.root, herd.group)

  // Large asteroids drifting around the featured creature, as in the prologue shots.
  const heroAt = new THREE.Vector3(...world.creature.position), body = world.creature.scale
  const big = rockMaterial({ map: aColor, normalMap: aNormal, ore: 0.35 })
  const drift: { mesh: THREE.Mesh; size: number; axis: THREE.Vector3; home: THREE.Vector3; phase: number }[] = ([[2.6, 1.5, -2.4, 0.30], [-3.4, 1.9, -4.2, 0.34], [3.6, -1.7, -1.2, 0.26], [-0.6, -2.5, -3.2, 0.36], [-6.2, 0.9, -7.5, 0.6], [6.6, 0.4, -6, 0.5], [1.75, -1.18, 2.5, 0.26], [1.95, 1.22, 2.9, 0.12]] as const).map(([x, y, z, s], i) => {
    const mesh = new THREE.Mesh(parts.Hero, big.material)
    mesh.scale.setScalar(s * body); mesh.rotation.set(i * 1.3, i * 2.1, i)
    space.add(mesh)
    return { mesh, size: s * body, axis: new THREE.Vector3(Math.sin(i * 3), Math.cos(i * 5), Math.sin(i * 7 + 1)).normalize(), home: new THREE.Vector3(x, y, z).multiplyScalar(body), phase: i * 1.7 }
  })

  const sun = new THREE.DirectionalLight(world.sun.color, world.sun.intensity)
  sun.position.copy(heroAt).addScaledVector(shared.uSun.value, 8 * body); sun.target.position.copy(heroAt)
  sun.castShadow = true
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.012 * body
  Object.assign(sun.shadow.camera, { left: -2.3 * body, right: 2.3 * body, top: 2.3 * body, bottom: -2.3 * body, near: 1 * body, far: 16 * body })
  // Bounce from the planet's blue limb.
  const bounce = new THREE.DirectionalLight(0x3aa9c4, 0.9)
  bounce.position.set(-4, -3, -10)
  space.add(sun, sun.target, bounce)

  const ground = createGround(shared, { color: gColor, normal: gNormal, data: gData, rock }, lods, plantFile.scene, phone)
  const mural = createMural(shared, fresco, rock, phone)
  ground.scene.environment = env.texture
  ground.scene.environmentIntensity = 0.4
  const stone = new THREE.Mesh(rocks[2], rockMaterial({ rock, ore: 0.8 }).material)
  stone.position.copy(ground.stoneAt); stone.scale.set(0.26, 0.5, 0.25); stone.rotation.set(0.15, 0.6, 0.25); stone.castShadow = true
  ground.scene.add(stone)

  // ── Post ──
  const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 900)
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4 })
  const composer = new EffectComposer(renderer, target)
  // The scene goes into its own target, because the lens pass needs its depth.
  const stage = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: phone ? 2 : 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
  stage.texture.generateMipmaps = true; stage.texture.minFilter = THREE.LinearMipmapLinearFilter
  let scene: THREE.Scene = space
  const lens = new ShaderPass(lensShader(phone ? world.focus.samples.phone : world.focus.samples.desktop))
  lens.uniforms.tScene.value = stage.texture; lens.uniforms.tDepth.value = stage.depthTexture
  // Second pass over the bent picture: only the creature, its prey and the lights.
  const nearPass = new RenderPass(space, camera)
  nearPass.clear = false; nearPass.clearDepth = true
  const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), world.post.bloom, world.post.bloomRadius, world.post.bloomThreshold)
  const final = new ShaderPass(FINAL)
  composer.addPass(lens); composer.addPass(nearPass); composer.addPass(bloom); composer.addPass(final)

  let width = 1, height = 1
  const setPixels = () => { for (const u of [sky.uPixel, dust.uPixel, meteors.uPixel, hero.uPixel, corona.uPixel, mural.uPixel, ground.uPixel]) u.value = (ratio * height) / 900 }
  const resize = () => {
    width = host.clientWidth || 1; height = host.clientHeight || 1
    renderer.setPixelRatio(ratio); renderer.setSize(width, height)
    composer.setPixelRatio(ratio); composer.setSize(width, height)
    stage.setSize(Math.floor(width * ratio), Math.floor(height * ratio)); haze.resize(stage.width, stage.height)
    setPixels()
  }
  const observer = new ResizeObserver(() => { resize(); if (!raf) frame(performance.now()) })

  // ── Camera path ──
  const keys = chapters.map((c) => ({ position: new THREE.Vector3(...c.camera.position), target: new THREE.Vector3(...c.camera.target), up: new THREE.Vector3(...(c.camera.up ?? [0, 1, 0])).normalize(), fov: c.camera.fov, shift: phone ? c.camera.phoneShift ?? [0, -0.16] : c.camera.shift, reach: phone ? c.camera.phoneReach ?? 1.5 : 1 }))
  let goal = 0, now = 0, active = false, raf = 0, last = 0, disposed = false, time = 40, slow = 0, frames = 0
  const drag = { yaw: 0, pitch: 0, yawGoal: 0, pitchGoal: 0 }, hover = { x: 0, y: 0, sx: 0, sy: 0 }
  let restingOn = 0
  const at = new THREE.Vector3(), look = new THREE.Vector3(), up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), side = new THREE.Vector3(), q = new THREE.Quaternion(), still = new THREE.Quaternion()

  const rockAt = escape.rockAt, beside = new THREE.Vector3(-0.74, 0.20, 0.64).normalize(), out = new THREE.Vector3()
  /**
   * One continuous shot from the crater to the orbit: the camera tilts up after the rock, catches up with
   * it, travels beside it while the planet sinks away, and backs off until the whole planet is in view.
   * The first half plays by itself after the strike; scrolling adds the rest, or hurries it along.
   */
  const shot = { auto: 0, p: 0, running: false }
  const updateShot = (dt: number) => {
    const t = now - ESCAPE, inside = t > -0.3 && t < 1.15, { from, to, auto } = world.flight
    if (!inside) { shot.auto = shot.p = 0; shot.running = false; return }
    if (!shot.running) {
      // Coming from the front the strike is seen; coming back from the orbit it lies some seconds in the past.
      const late = reduced || t > 0.5; shot.running = true; shot.auto = late && !reduced ? 1 : 0
      escape.begin(crater, late ? time - 5 : time); meteors.strike(crater, late ? time - 5 : time)
    }
    if (escape.age(time) > auto.delay) shot.auto = Math.min(1, shot.auto + dt / auto.seconds)
    shot.p = lerp(THREE.MathUtils.smootherstep(shot.auto, 0, 1) * auto.share * smoothstep(t, -0.24, 0.08), 1, clamp((t - from) / (to - from), 0, 1))
  }
  const followRock = () => {
    const k0 = keys[ESCAPE], k1 = keys[ESCAPE + 1], p = shot.p, [c0, c1] = world.flight.catchUp, [b0, b1] = world.flight.pullBack
    const tilt = smoothstep(p, 0, 0.36), caught = THREE.MathUtils.smootherstep(p, c0, c1), back = THREE.MathUtils.smootherstep(p, b0, b1)
    a.copy(k0.position).sub(k0.target).multiplyScalar(k0.reach).add(k0.target)
    b.copy(k1.position).sub(k1.target).multiplyScalar(k1.reach)
    // Where the camera is seen from the thing it looks at: direction and distance change separately, the
    // distance by a constant factor, so the pull-back has one even speed on screen.
    const far = b.length(), near = world.flight.distance * k0.reach; b.normalize()
    const distance = near * (far / near) ** back
    q.setFromUnitVectors(beside, b); out.copy(beside).applyQuaternion(q.slerp(still, 1 - back)).multiplyScalar(distance)
    // The view drifts from the rock to the planet only as fast as both shrink into the distance.
    const settle = smoothstep(((distance - near) / (far - near)) ** 0.8, 0, 1)
    // Catching up: the camera swings around the rock instead of flying through it.
    b.copy(a).sub(rockAt); const wide = b.length(), close = out.length()
    q.setFromUnitVectors(b.divideScalar(wide), side.copy(out).divideScalar(close))
    b.applyQuaternion(still.identity().slerp(q, caught)).multiplyScalar(wide * (close / wide) ** caught); still.identity()
    at.copy(rockAt).lerp(k1.target, settle).add(b)
    look.copy(k0.target).lerp(rockAt, tilt).lerp(k1.target, settle)
    const s = smoothstep(p, 0.15, 0.95)
    up.lerpVectors(k0.up, k1.up, s).normalize(); camera.fov = lerp(k0.fov, k1.fov, s)
    return [lerp(k0.shift[0], k1.shift[0], s), lerp(k0.shift[1], k1.shift[1], s)]
  }
  const placeCamera = (t: number) => {
    if (t >= ESCAPE - world.dwell && t < ESCAPE + 1) return followRock()
    const i = Math.min(Math.floor(t), keys.length - 2), f = smoothstep(clamp((t - i - world.dwell) / (1 - 2 * world.dwell), 0, 1), 0, 1)
    const k0 = keys[i], k1 = keys[i + 1]
    look.lerpVectors(k0.target, k1.target, f); up.lerpVectors(k0.up, k1.up, f).normalize()
    // Swing around the planet instead of cutting through it.
    a.copy(k0.position).sub(k0.target).multiplyScalar(k0.reach).add(k0.target); b.copy(k1.position).sub(k1.target).multiplyScalar(k1.reach).add(k1.target)
    const ra = a.length(), rb = b.length()
    q.setFromUnitVectors(a.normalize(), b.normalize()); q.slerp(new THREE.Quaternion(), 1 - f)
    at.copy(a).applyQuaternion(q).multiplyScalar(lerp(ra, rb, f))
    camera.fov = lerp(k0.fov, k1.fov, f)
    return [lerp(k0.shift[0], k1.shift[0], f), lerp(k0.shift[1], k1.shift[1], f)]
  }
  const orbitCamera = (strength: number) => {
    const yaw = drag.yaw - hover.sx * 0.05 * strength, pitch = drag.pitch - hover.sy * 0.03 * strength
    a.copy(at).sub(look)
    side.crossVectors(up, a).normalize()
    a.applyAxisAngle(up, yaw).applyAxisAngle(side.applyAxisAngle(up, yaw), pitch)
    at.copy(look).add(a)
    const r = at.length()
    if (r < 10.9) at.multiplyScalar(10.9 / r)
  }

  // ── Interaction ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), sphere = new THREE.Sphere(new THREE.Vector3(), 10), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit2 = new THREE.Vector3()
  const current = () => chapters[Math.round(now)]
  const randomSite = () => {
    // Somewhere bright and visible to the camera, away from the protected belt.
    for (let i = 0; i < 40; i++) {
      hit.randomDirection()
      if (Math.abs(hit.y) > 0.3 && hit.dot(shared.uSun.value) > -0.15 && hit.dot(a.copy(camera.position).normalize()) > 0.45) break
    }
    return hit.multiplyScalar(10)
  }
  const randomRing = () => {
    const base = Math.atan2(camera.position.z, camera.position.x), an = base + (current().id === 'shield' ? -0.35 + Math.random() * 0.7 : (Math.random() - 0.5) * 0.9), r = 16 + Math.random() * 4.5
    return hit.set(Math.cos(an) * r, 0, Math.sin(an) * r)
  }
  const auto = () => {
    const id = current().id
    if (current().meteors === 'both') {
      // Three in four come in low and meet the ring; the others miss it and fall near a pole.
      if (turn++ % 4 !== 3) return meteors.launch('ring', randomRing(), time)
      const lit = Math.atan2(camera.position.z, camera.position.x) + (Math.random() - 0.3) * 0.9, y = 0.62 + Math.random() * 0.25, h = Math.sqrt(1 - y * y)
      meteors.launch('planet', new THREE.Vector3(Math.cos(lit) * h, y, Math.sin(lit) * h).multiplyScalar(10), time)
    }
    else if (id === 'impact') { const s = new THREE.Vector3(...(current().site ?? [0, 1, 0])).normalize(); s.addScaledVector(a.randomDirection(), 0.16).normalize(); meteors.launch('planet', s.multiplyScalar(10), time) }
    else meteors.launch('planet', randomSite(), time)
  }
  let nextAuto = 0, turn = 0

  const anchorPosition = (anchor: Anchor, out: THREE.Vector3) => {
    if (typeof anchor !== 'string') return out.set(...anchor)
    return hero.point(anchor, camera, out)
  }
  const points = new Map<string, ScreenPoint>(), v = new THREE.Vector3()
  const updatePoints = (onGround: boolean) => {
    const chapter = current()
    points.clear()
    for (const note of chapter.notes) {
      if (!note.at) continue
      anchorPosition(note.at, v)
      let visible = Math.abs(now - Math.round(now)) < 0.42 && !onGround
      if (visible) {
        // Hidden behind the planet?
        a.copy(v).sub(camera.position); const d = a.length(); ray.set(camera.position, a.normalize())
        const h = ray.ray.intersectSphere(sphere, b); if (h && h.distanceTo(camera.position) < d - 0.4) visible = false
      }
      if (note.at === 'prey' && !hero.hasPrey()) visible = false
      v.project(camera)
      if (v.z > 1 || Math.abs(v.x) > 0.99 || Math.abs(v.y) > 0.99) visible = false
      points.set(note.id, { x: (v.x * 0.5 + 0.5) * width, y: (0.5 - v.y * 0.5) * height, visible })
    }
    options.onPoints(points)
  }

  /** Eased 0–1 between two moments of the story, given as chapter id + offset. */
  const during = (from: [string, number], to: [string, number]) => smoothstep(now, index(from[0]) + from[1], index(to[0]) + to[1])
  const nearObjects = [hero.root]
  for (const o of nearObjects) o.traverse((c) => c.layers.enable(NEAR))
  space.traverse((o) => { if (o instanceof THREE.Light) o.layers.enable(NEAR) })
  for (const g of [meteors.group, dust.points, herd.group]) g.traverse((o) => { if ((o instanceof THREE.Mesh || o instanceof THREE.Points) && ([o.material].flat() as THREE.Material[]).every((m) => m.transparent)) o.layers.set(LATE) })
  const setBent = (bent: boolean) => { for (const o of nearObjects) o.traverse((c) => { if (!(c instanceof THREE.Light)) { if (bent) c.layers.disable(0); else c.layers.enable(0) } }) }

  const step = (dt: number) => {
    time += reduced ? 0 : dt
    now = reduced ? goal : now + (goal - now) * (1 - Math.exp(-dt / world.cameraFollow))
    if (Math.abs(goal - now) < 0.0004) now = goal
    if (Math.round(now) !== restingOn) { restingOn = Math.round(now); drag.yawGoal = drag.pitchGoal = 0; nextAuto = time + 0.7 }
    const ease = 1 - Math.exp(-dt / 0.14)
    drag.yaw += (drag.yawGoal - drag.yaw) * ease; drag.pitch += (drag.pitchGoal - drag.pitch) * ease
    hover.sx += (hover.x - hover.sx) * ease * 0.35; hover.sy += (hover.y - hover.sy) * ease * 0.35

    const weight = (id: string) => clamp(1 - Math.abs(now - index(id)) * 1.6, 0, 1)
    // Cloud between space and ground; darkness on either side of the cave.
    const passing = (at: number) => smoothstep(0.17 - Math.abs(now - at), 0, 0.12)
    const veil = passing(GROUND - 0.5), dark = Math.max(passing(MURAL - 0.5), passing(OCEAN + 0.5))
    const onGround = now > GROUND - 0.5 && now <= MURAL - 0.5, inCave = now > MURAL - 0.5 && now < OCEAN + 0.5

    shared.uTime.value = time
    if (!reduced && time > nextAuto && !onGround && !inCave && current().meteors) { auto(); nextAuto = time + world.meteor.interval * (0.75 + Math.random() * 0.6) * (current().id === 'shield' ? 0.6 : 1) }

    lens.uniforms.uRadius.value = lens.uniforms.uBlur.value = lens.uniforms.uRipple.value = 0; nearPass.enabled = false
    camera.layers.set(0)
    if (onGround) {
      const off = now - GROUND, lift = off < 0 ? Math.pow(clamp((-off - 0.2) / 0.3, 0, 1), 2) * 16 : 0
      at.copy(ground.eye); at.y += lift
      const yaw = drag.yaw * 0.6 - hover.sx * 0.05, pitch = clamp(drag.pitch * 0.45 - hover.sy * 0.025, -0.16, 0.5)
      // The gaze slowly rises from the camp to the arch.
      const facing = (phone ? 0.30 : 0.10) - yaw
      look.set(Math.sin(facing), Math.sin((phone ? 0.32 : 0.37) + off * 0.12 + pitch) - lift * 0.03, -Math.cos(facing)).add(at)
      camera.up.set(0, 1, 0); camera.position.copy(at); camera.fov = phone ? 72 : 60; camera.near = 0.02; camera.lookAt(look)
      camera.aspect = width / height; camera.clearViewOffset(); camera.updateProjectionMatrix()
      if (phone) camera.setViewOffset(width, height, 0, height * 0.18, width, height)
      ground.update(time)
      scene = ground.scene
    } else if (inCave) {
      const leg = clamp(WALK.findIndex(([t]) => t > now), 1, WALK.length - 1), [t0, w0] = WALK[leg - 1], [t1, w1] = WALK[leg], along = lerp(w0, w1, smoothstep(now, t0, t1))
      camera.aspect = width / height
      mural.update(camera, along, time, { x: hover.sx + drag.yaw, y: hover.sy }, phone)
      camera.setViewOffset(width, height, 0, height * (phone ? 0.16 : 0.10), width, height)
      camera.updateProjectionMatrix()
      scene = mural.scene
    } else {
      updateShot(reduced ? 0 : dt)
      escape.update(time, shot.running ? smoothstep(now, ESCAPE - 0.3, ESCAPE - 0.22) * (1 - smoothstep(shot.p, 0.86, 1)) : 0, shot.p, camera.position)
      const [sx, sy] = placeCamera(now)
      orbitCamera(1)
      camera.up.copy(up); camera.position.copy(at); camera.lookAt(look)
      camera.near = clamp(at.distanceTo(heroAt) * 0.08, 0.03, 0.4)
      camera.aspect = width / height
      camera.setViewOffset(width, height, -sx * width, -sy * height, width, height)
      planet.uCloud.value = time * world.planet.cloudRadPerSecond * 0.16
      corona.uPower.value = world.corona.power

      // The history: debris, creatures, ring, life. Each begins only after its cause.
      const rocksBorn = during(['escape', 0.25], ['orbit', 0.3]), arrival = during(['orbit', 0.4], ['creature', -0.12]), herdArrival = during(['devour', 0.2], ['ring', 0.1])
      const grown = during(['devour', 0.36], ['ring', 0.4]), life = during(['shield', -0.35], ['shield', 0.42])
      shared.uGrow.value = grown; planet.uLife.value = life
      planet.uCity.value = during(['humans', -0.68], ['humans', -0.1])
      const close = smoothstep(weight('escape'), 0.05, 0.35)
      meteors.setDebris(close < 0.5)
      swarm.uBorn.value = rocksBorn; swarm.group.visible = rocksBorn > 0.001; swarm.uFlat.value = grown
      ring.update(at.y)
      belt.uCamAngle.value = Math.atan2(at.z, at.x); belt.uFlow.value = time * world.ring.radPerSecond
      const r = Math.hypot(at.x, at.z), closeness = 1 - smoothstep(Math.max(r - world.ring.outer, Math.abs(at.y) - 3), 0, 9)
      belt.uShow.value = closeness * rocksBorn * (0.45 + 0.55 * grown) * (1 - weight('devour') * 0.55); belt.group.visible = belt.uShow.value > 0.01
      dust.uShow.value = closeness * (0.25 * arrival + 0.75 * grown); dust.points.visible = dust.uShow.value > 0.01
      meteors.update(time); plumes.update(time)
      hero.update(time, reduced ? 0 : dt, arrival, weight('devour'))
      herd.update(time, herdArrival)
      // Keep the frame clean while the creature is feeding.
      for (const d of drift) {
        a.copy(d.home).multiplyScalar(1 + weight('devour') * 0.6)
        const shown = smoothstep(rocksBorn, 0.55, 0.95); d.mesh.visible = shown > 0; d.mesh.scale.setScalar(d.size * Math.max(shown, 0.001))
        d.mesh.position.copy(heroAt).add(a); d.mesh.position.y += Math.sin(time * 0.22 + d.phase) * 0.08 * body
        d.mesh.rotateOnAxis(d.axis, reduced ? 0 : dt * 0.07)
      }
      scene = space

      // Space bends around the creature while the camera is close to it.
      camera.updateMatrixWorld(); hero.root.updateMatrixWorld()
      const distance = v.copy(hero.root.position).distanceTo(camera.position), reach = distance / body, bent = arrival > 0.02 && reach < 16
      setBent(bent)
      if (bent) {
        const half = Math.tan((camera.fov * Math.PI) / 360) * distance
        v.project(camera)
        const u = lens.uniforms, strength = 1 - smoothstep(reach, 9, 16)
        u.uCentre.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5); u.uAspect.value = width / height
        u.uRadius.value = Math.max(0.0011, (body * world.lens.radius * 0.5) / half); u.uStrength.value = world.lens.strength * strength * (1 + hero.flare.value * 0.25); u.uTwist.value = world.lens.twist * strength * (1 + hero.flare.value); u.uRipple.value = world.lens.ripple * hero.flare.value
        u.uFocus.value = distance; u.uBlur.value = strength * lerp(world.focus.creature, world.focus.devour, weight('devour'))
        nearPass.enabled = true
      }
      // While the camera travels with the rock, the planet behind it goes slightly soft.
      const p = shot.p, following = smoothstep(p, 0.12, 0.4) * (1 - smoothstep(p, 0.52, 0.74))
      if (!bent && following > 0) { lens.uniforms.uFocus.value = rockAt.distanceTo(camera.position); lens.uniforms.uBlur.value = world.focus.devour * 0.55 * following }
    }
    camera.updateMatrixWorld()
    updatePoints(onGround)
    lens.uniforms.uTime.value = time; lens.uniforms.uRange.value.set(camera.near, camera.far)
    if (scene === ground.scene) ground.prepare(renderer, camera, stage.width, stage.height)
    const hazy = scene === space && shared.uGrow.value > 0.002
    if (!hazy) camera.layers.enable(LATE)
    renderer.setRenderTarget(stage); renderer.clear(); renderer.render(scene, camera)
    camera.layers.set(0)
    if (hazy) {
      const over = haze.render(renderer, stage, camera), background = space.background, auto = renderer.autoClear
      camera.layers.set(LATE); space.background = null; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false
      renderer.render(space, camera)
      renderer.shadowMap.autoUpdate = true; renderer.autoClear = auto; space.background = background; camera.layers.set(0)
      lens.uniforms.tScene.value = over.texture
    } else lens.uniforms.tScene.value = stage.texture
    final.uniforms.uTime.value = time; final.uniforms.uVeil.value = veil; final.uniforms.uDark.value = dark; final.uniforms.uAspect.value = width / height
    bloom.strength = world.post.bloom * (onGround ? 0.6 : 1)
    if (nearPass.enabled) {
      // The two space passes look at different layers, so they are rendered around a layer switch.
      const render = nearPass.render.bind(nearPass)
      nearPass.render = (...args) => { camera.layers.set(NEAR); const background = space.background; space.background = null; render(...args); space.background = background; camera.layers.set(0) }
      composer.render(dt)
      nearPass.render = render
    } else composer.render(dt)
  }

  const frame = (t: number) => {
    raf = 0
    if (disposed) return
    const real = (t - last) / 1000 || 0
    last = t
    step(clamp(real, 0.001, 0.05))
    // Trade resolution for smoothness when the machine cannot keep up.
    if (active && real < 0.25) {
      frames++; slow += real
      if (frames >= 50) {
        if (slow / frames > 0.026 && ratio > world.maxPixelRatio.min) { ratio = Math.max(world.maxPixelRatio.min, ratio * 0.82); resize() }
        frames = 0; slow = 0
      }
    }
    const moving = Math.abs(goal - now) > 0 || Math.abs(drag.yawGoal - drag.yaw) > 0.001 || Math.abs(drag.pitchGoal - drag.pitch) > 0.001 || (!reduced && hero.isFeeding())
    if (active && !document.hidden && (!reduced || moving)) raf = requestAnimationFrame(frame)
  }
  const wake = () => { if (!raf && active && !document.hidden && !disposed) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  document.addEventListener('visibilitychange', wake)

  resize()
  // Compile both scenes up front so the first descent does not stutter.
  await renderer.compileAsync(space, camera)
  await renderer.compileAsync(ground.scene, camera)
  await renderer.compileAsync(mural.scene, camera)
  // Compiling is not enough: textures and GPU pipelines are only set up by the first real draw, which
  // stopped phones for seconds when the creature appeared. Draw every chapter once while still loading.
  for (const t of [...keys.keys(), 0]) {
    goal = now = t
    step(0.001)
    renderer.getContext().finish()
    await new Promise((resolve) => setTimeout(resolve))
  }
  // Lets the impacts that were set off meanwhile grow old and disappear.
  time += 120
  observer.observe(host)
  step(0.016)
  options.onReady()

  const api: WorldApi = {
    setProgress: (t) => { goal = clamp(t, 0, keys.length - 1); wake() },
    setActive: (value) => { active = value; if (value) wake(); else { cancelAnimationFrame(raf); raf = 0 } },
    orbit: (dx, dy) => { drag.yawGoal -= dx * world.drag.radPerPx; drag.pitchGoal = clamp(drag.pitchGoal - dy * world.drag.radPerPx, -world.drag.maxPitch, world.drag.maxPitch); wake() },
    pointer: (x, y) => { hover.x = x; hover.y = y },
    pick: (x, y) => {
      const id = current().id
      if (id === 'protected' || id === 'escape' || inPainting(id) || reduced) return false
      ray.setFromCamera(ndc.set(x, y), camera)
      if (id === 'devour' || id === 'creature') {
        if (!ray.ray.intersectsSphere(new THREE.Sphere(hero.root.position, 1.5))) return false
        if (id === 'devour') hero.feedNow()
        return id === 'devour'
      }
      const onPlanet = ray.ray.intersectSphere(sphere, hit), onRing = ray.ray.intersectPlane(plane, hit2)
      const r = onRing ? Math.hypot(hit2.x, hit2.z) : 0
      const ringFirst = shared.uGrow.value > 0.9 && onRing && r > world.ring.inner + 0.4 && r < world.ring.outer - 0.4 && (!onPlanet || hit2.distanceTo(camera.position) < hit.distanceTo(camera.position))
      if (ringFirst) { meteors.launch('ring', hit2, time); return true }
      if (onPlanet) { meteors.launch('planet', hit, time); return true }
      return false
    },
    refreshRing: () => { ringLook.apply(); const old = shared.uRing.value; shared.uRing.value = ringTexture(); old.dispose(); wake() },
    dispose: () => {
      disposed = true
      cancelAnimationFrame(raf); observer.disconnect(); document.removeEventListener('visibilitychange', wake)
      for (const scene of [space, ground.scene, mural.scene]) scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) { o.geometry.dispose(); for (const m of [o.material].flat() as THREE.Material[]) m.dispose() }
      })
      for (const t of textures) t.dispose()
      shared.uRing.value.dispose(); ring.dispose(); haze.dispose(); ground.dispose(); sky.dispose(); env.dispose(); target.dispose(); stage.depthTexture?.dispose(); stage.dispose(); bloom.dispose(); composer.dispose(); renderer.dispose()
      renderer.domElement.remove()
    },
  }
  if (import.meta.env.DEV) Object.assign(window, { __stjornur: { api, step, camera, hero, meteors, space, ground, mural, corona, ring, shared, renderer, bloom, lens, planet, swarm, belt, keys, jump: (t: number) => { goal = now = t; for (let i = 0; i < 3; i++) step(0.016) } } })
  return api
}
