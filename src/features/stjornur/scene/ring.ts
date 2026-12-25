import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { RING } from './glsl'
import { IMPACT_SLOTS, type Shared } from './planet'
import { RING_LOOK } from './ringLook'

const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

/**
 * Radial profile of the ring: colour (rgb) and density (a). Ringlets are laid one after another, each with
 * its own random width, density and brightness, so no two distances between lines are alike. Anything
 * sampled at an even step (or a sine) reads as tree rings.
 */
export function ringTexture() {
  const { zones, seed, lineWidth, lineContrast, lineSoftness } = world.ring.look, ZONES = [...zones].sort((a, b) => a.at - b.at)
  const n = 4096, rand = random(Math.max(1, Math.round(seed))), density = new Float32Array(n), light = new Float32Array(n)
  let x = 0, zone = 0, d = 0, l = 0.4
  while (x < 1) {
    while (zone < ZONES.length - 1 && x >= ZONES[zone + 1].at) zone++
    const z = ZONES[zone], end = zone < ZONES.length - 1 ? ZONES[zone + 1].at : 1
    // Widths spread over a factor of ten or so: mostly hairlines, now and then a broad one.
    const to = Math.min(end, x + Math.max(0.0005, z.width * lineWidth * Math.exp((rand() + rand() - 1) * 1.7)))
    const d1 = z.density * (1 + (rand() - 0.5) * 2 * z.dv * lineContrast), l1 = z.light * (1 + (rand() - 0.5) * 1.5 * z.lv * lineContrast), soft = Math.min(to - x, (0.0008 + rand() ** 3 * 0.012) * Math.max(lineSoftness, 0.05))
    for (let i = Math.ceil(x * n); i < Math.min(n, Math.ceil(to * n)); i++) { const w = THREE.MathUtils.smoothstep(i / n, x, x + soft); density[i] = d + (d1 - d) * w; light[i] = l + (l1 - l) * w }
    x = to; d = d1; l = l1
  }
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) { const v = Math.min(1, Math.max(0.05, light[i])); data.set([255 * v, 255 * v, 255 * v, 255 * Math.min(0.96, Math.max(0, density[i]))], i * 4) }
  const texture = new THREE.DataTexture(data, n, 1)
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/**
 * Radial profile of the ring in the sky above the camp. Colour (rgb) and density (a), from the planet outwards. The zones are laid
 * out by hand with unequal widths and unequal gaps, and the fine structure comes and goes, because any
 * even spacing reads as tree rings.
 */
const SKY_ZONES = [
  // start, density, how much fine structure, softness of the edge towards the planet
  [0.0, 0.0, 0, 0.01], [0.015, 0.16, 0.2, 0.03], [0.075, 0.5, 0.5, 0.02], [0.172, 0.1, 0.3, 0.004], [0.186, 0.88, 0.35, 0.006], [0.292, 0.97, 0.12, 0.02],
  [0.388, 0.6, 0.9, 0.012], [0.441, 0.16, 0.4, 0.003], [0.452, 0.86, 0.6, 0.004], [0.517, 0.05, 0.2, 0.004], [0.55, 0.52, 0.8, 0.012], [0.604, 0.7, 0.25, 0.02],
  [0.735, 0.6, 0.7, 0.03], [0.785, 0.2, 0.3, 0.005], [0.802, 0.5, 0.3, 0.012], [0.9, 0.22, 0.4, 0.04], [0.965, 0.0, 0, 0.035],
] as const
export function skyRingTexture() {
  const n = 2048, rand = random(7)
  const layer = (count: number) => {
    const v = Array.from({ length: count + 2 }, rand)
    return (x: number) => { const p = Math.min(1, Math.max(0, x)) * count, i = Math.floor(p), f = p - i, s = f * f * (3 - 2 * f); return v[i] * (1 - s) + v[i + 1] * s }
  }
  const slow = layer(9), bend = layer(13), a = layer(23), b = layer(74), c = layer(260), d = layer(760)
  const ss = (lo: number, hi: number, x: number) => { const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo))); return t * t * (3 - 2 * t) }
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const x = i / (n - 1)
    let base = 0, detail = 0
    for (const [start, density, fine, soft] of SKY_ZONES) { const w = ss(start - soft, start + soft, x); base += (density - base) * w; detail += (fine - detail) * w }
    // Stretching the coordinate squeezes the ringlets together in some places and pulls them apart in others.
    const y = x + (bend(x) - 0.5) * 0.11, strong = ss(0.35, 0.75, slow(x))
    const lines = (a(y) - 0.5) * 0.7 + (b(y) - 0.5) * (0.25 + 0.75 * strong) + (c(y) - 0.5) * 0.55 * strong + (d(y) - 0.5) * 0.3 * strong
    const density = Math.min(0.99, Math.max(0, base * (1 + lines * detail * 1.7)))
    const light = Math.min(1, Math.max(0.06, 0.62 + lines * (0.18 + 0.42 * detail) + 0.16 * (slow(1 - x) - 0.5)))
    data.set([255 * light, 255 * light * 0.97, 255 * light, 255 * density], i * 4)
  }
  const texture = new THREE.DataTexture(data, n, 1)
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Tiling fractal noise in four channels, sampled instead of computing noise per ring layer. */
function noiseTexture() {
  const n = 256, rand = random(91), data = new Uint8Array(n * n * 4)
  for (let ch = 0; ch < 4; ch++) {
    const octaves = [4, 8, 16, 32, 64].map((size) => ({ size, v: Array.from({ length: size * size }, rand) }))
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let sum = 0, amp = 0.5
      for (const { size, v } of octaves) {
        const px = (x / n) * size, py = (y / n) * size, i = Math.floor(px), j = Math.floor(py), fx = px - i, fy = py - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), i1 = (i + 1) % size, j1 = (j + 1) % size
        sum += amp * ((v[j * size + i] * (1 - sx) + v[j * size + i1] * sx) * (1 - sy) + (v[j1 * size + i] * (1 - sx) + v[j1 * size + i1] * sx) * sy)
        amp *= 0.55
      }
      data[(y * n + x) * 4 + ch] = Math.min(255, Math.max(0, (sum / 1.055 - 0.5) * 1.7 + 0.5) * 255)
    }
  }
  const texture = new THREE.DataTexture(data, n, n)
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

/** Shepherd moons that keep the two gaps open: angle at time 0 and orbit radius. */
export const SHEPHERDS = [[0.9, 0.641, 0.17], [2.7, 0.874, 0.11], [-1.35, 0.874, 0.09], [-2.4, 0.641, 0.12]] as const

/**
 * The ring as a slab: several sheets stacked through its thickness, each with its own clumps, so
 * the disc shows parallax, an edge and a soft top. `uGrow` (0–1) sweeps it around the planet from
 * the place where the featured creature feeds.
 *
 * Every sheet is drawn in two halves, because the planet's glow writes no depth: the half behind the
 * planet goes before the glow and the half in front of it after, so the glow always lies in between.
 */
export function createRing(shared: Shared, layers: number) {
  const { inner, outer } = world.ring
  const group = new THREE.Group(), noise = noiseTexture()
  const uOrigin = { value: Math.atan2(world.creature.position[2], world.creature.position[0]) }
  const geometry = new THREE.RingGeometry(inner, outer, 320, 20)
  geometry.rotateX(-Math.PI / 2)
  let total = 0
  for (let i = 0; i < layers; i++) total += Math.exp(-((((i + 0.5) / layers) * 2 - 1) ** 2) * 1.8)
  const sheets = (half: 1 | -1) => Array.from({ length: layers }, (_, i) => {
    const s = ((i + 0.5) / layers) * 2 - 1
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { ...shared, tNoise: { value: noise }, uS: { value: s }, uHalf: { value: half }, uW: { value: Math.exp(-s * s * 1.8) / total }, uOrigin },
      vertexShader: /* glsl */`uniform float uS,uThick; varying vec3 vP;
        void main(){ vec3 p=position; float r=length(p.xz), a=atan(p.z,p.x); float x=(r-${inner.toFixed(2)})/${(outer - inner).toFixed(2)};
          // Rounded edges, and slow bending waves that lift the whole slab.
          float t=uThick*pow(smoothstep(0.,.10,x)*smoothstep(1.,.90,x),.5)*(.82+.22*sin(a*3.+r*.9)*sin(a*5.-r)); p.y=uS*t+.10*sin(a*2.+r*.55)*smoothstep(.3,1.,x); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: /* glsl */`
        ${RING} ${RING_LOOK}
        uniform sampler2D tNoise; uniform float uTime,uS,uW,uOrigin,uHalf; uniform vec3 uEnergy; uniform vec4 uRingHits[${IMPACT_SLOTS}]; varying vec3 vP;
        const float TAU=6.2831853;
        void main(){
          // Behind: the line of sight has already passed its closest point to the planet's centre.
          if((dot(vP,vP-cameraPosition)>0.)!=(uHalf<0.)) discard;
          float r=length(vP.xz), x=(r-uRingR.x)/(uRingR.y-uRingR.x), ang=atan(vP.z,vP.x); vec3 V=cameraPosition-vP; float dist=length(V); V/=dist;
          float turn=ang+uTime*${world.ring.radPerSecond.toFixed(4)}; float u=turn/TAU;
          // Moons in the gaps raise waves along the edges behind them.
          float push=0.; ${SHEPHERDS.map(([a, at]) => `{ float da=mod(turn-(${a.toFixed(2)}),TAU); float g=x-${at.toFixed(3)}; push+=sin(da*46.)*exp(-da*2.6)*.0075*exp(-g*g*900.); da=TAU-da; push+=sin(da*46.)*exp(-da*2.6)*.0075*exp(-g*g*900.)*step(g,0.); }`).join(' ')}
          // Focus lies on the planet: what is much closer to the camera loses its fine lines.
          float blur=smoothstep(.18,.62,1.-dist/length(cameraPosition))*uDefocus; float n1=around(5.), n2=around(34.), n3=around(210.);
          vec4 big=texture2D(tNoise,vec2(u*n1,x*1.7+uS*.13)), mid=texture2D(tNoise,vec2(u*n2+x*2.6,x*9.+uS*.37),blur*2.), fin=texture2D(tNoise,vec2(u*n3+x*9.,x*46.+uS*.71),blur*4.);
          float xr=r+uWaves*(push*(uRingR.y-uRingR.x)+(big.g-.5)*.10); float xk=(xr-uRingR.x)/(uRingR.y-uRingR.x); vec4 k=texture2D(uRing,vec2(clamp(xk,0.,1.),.5),blur*5.5)*step(0.,xk)*step(xk,1.);
          float near=1.-smoothstep(4.,30.,dist), close=1.-smoothstep(1.5,11.,dist);
          // Clumps, wakes and spokes break the even grooves.
          float wake=smoothstep(.25,.85,mid.r*.65+fin.g*.35); float clump=mix(1.,.34+big.r*1.35,.45*uClump)*mix(1.,.35+wake*1.3,(.35+.45*near)*uClump)*mix(1.,.3+fin.b*1.5,min(close*.8+.25*uGrain,1.)*uGrain);
          float knots=smoothstep(.62,.9,mid.b)*smoothstep(.86,.89,x)*smoothstep(.94,.91,x);
          float dens=clamp(k.a*clump*(.82+.5*(uS*.5+.5)*mix(.2,big.b-.3,uClump))*uOpacity+knots*.5*uClump,0.,.97);
          // Every place has its own height: clumps rise out of the slab, gaps sink into it. The same height
          // field, read a step towards the sun, gives the shadow one clump throws on the next.
          float tall=clamp(.16+k.a*.42+(1.-uClump)*.30+uClump*((big.b-.42)*.85+(mid.g-.5)*.55)+uGrain*(fin.g-.5)*.22*near,.05,1.); float lvl=abs(uS); dens=min(dens*(1.-smoothstep(tall*.45,tall,lvl))*1.45,.97);
          float turnS=(cos(ang)*uSun.z-sin(ang)*uSun.x)*.55/max(r,1.); float xS=(cos(ang)*uSun.x+sin(ang)*uSun.z)*.55/(uRingR.y-uRingR.x);
          vec2 sb=vec2((u+turnS/TAU)*n1,(x+xS)*1.7+uS*.13), sm=vec2((u+turnS/TAU)*n2+(x+xS)*2.6,(x+xS)*9.+uS*.37); float tallS=clamp(.16+k.a*.42+uClump*((texture2D(tNoise,sb).b-.42)*.85+(texture2D(tNoise,sm).g-.5)*.55),.05,1.);
          float hidden=smoothstep(-.10,.45,tallS-uS*.9);
          // Growth: dust spreads both ways along the creature's orbit until the ends meet.
          float da0=ang-uOrigin; float trail=abs(atan(sin(da0),cos(da0)))/3.1416; float th=.50*trail+.30*abs(x-.42)+.26*(big.a*.6+mid.g*.4); float grown=smoothstep(th,th+.16,uGrow*1.25); dens*=grown;
          float front=grown*(1.-smoothstep(th+.10,th+.42,uGrow*1.25))*(1.-smoothstep(.85,1.,uGrow));
          // Sun through the slab: denser ringlets shade the ones behind them, the top is brighter than the underside.
          float toSun=dot(normalize(vP.xz),uSun.xz); float block=textureLod(uRing,vec2(clamp(x+toSun*.022,0.,1.),.5),1.5).a; float self=1.-.55*uRelief*smoothstep(.25,.9,block)*(1.-k.a*.5);
          float lit=planetShadow(vP)*self*mix(.34,1.30,uS*.5+.5)*(1.-hidden*.62*uRelief);
          float phase=pow(max(dot(-V,uSun),0.),5.); float same=V.y*uSun.y>0.?1.:.5+.5*(1.-k.a);
          vec3 kc=pow(k.rgb,vec3(uContrast))*ringTint(x)*(mix(1.,.62+.50*big.r+.40*(mid.g-.5),uClump)+uGrain*(fin.g-.5)*.45*(1.-blur))*mix(vec3(1.),vec3(1.10,.98,.90),smoothstep(.45,.75,big.b)*.7*uClump);
          vec3 col=(kc*lit*same*2.05+kc*vec3(.45,.85,1.)*phase*2.4*lit)*uBright+kc*vec3(.10,.13,.155)*uFill;
          // Energy left in the freshest grains.
          // Ore dust still carries energy: it glows from inside the denser clumps, and drifts in slow pulses.
          float pulse=.65+.35*sin(uTime*.35+big.b*14.+ang*2.); float ember=smoothstep(.46,.82,big.a)*(.25+.75*wake)*k.a*pulse*mix(1.4,.12,smoothstep(.10,.62,x)); col+=uGlowCol*uSpots*(vec3(.55,.95,1.)*ember*(.34+.22*(1.-lvl))+smoothstep(.72,.95,fin.r)*wake*(.30+.5*close)*mix(1.,.2,smoothstep(.2,.7,x))); col+=uEnergy*front*.55*(.4+mid.r);
          // Only dust that is really there lights up, and mostly near the middle sheet: equal light on every
          // sheet would show the stack as a ladder of bands.
          float inside=exp(-uS*uS*40.), matter=smoothstep(.05,.55,dens)*(.25+1.1*wake)*(.4+fin.b);
          // Closest to the planet the dust is still full of energy.
          col+=uGlowCol*uGlow*vec3(.35,.92,1.12)*pow(1.-smoothstep(0.,uReach,x),2.)*(.10+.42*mix(.30,big.r*wake,uClump))*k.a;
          for(int i=0;i<${IMPACT_SLOTS};i++){ float a=uTime-uRingHits[i].w; if(a<0.||a>5.) continue; vec2 hd=vec2(cos(uRingHits[i].z),sin(uRingHits[i].z)), rel=vP.xz-uRingHits[i].xy; float run=min(a*7.,8.5), al=dot(rel,hd)+8.5; float d=length(rel+hd*(8.5-clamp(al,0.,run)));
            float lag=max(a-max(al,0.)/7.,0.); float w=exp(-pow((d-.10-lag*.28)/(.06+lag*.12),2.))*exp(-lag*1.1)*(.2+mid.r)*step(-.3,al), core=exp(-d*d*22.)*exp(-lag*2.4)*(.3+fin.g);
            // The rock ploughs a channel: dust is thrown aside, heated for a moment, and its energy glows on in the wake.
            float channel=exp(-d*d*(30./(1.+lag*2.5)))*smoothstep(0.,.25,lag)*exp(-lag*.55)*step(-.1,al); dens*=1.-channel*.75;
            col+=mix(vec3(1.5,.62,.22),uEnergy*1.1,smoothstep(.10,.9,lag))*(w*.75+core*.7)*matter*inside; dens=mix(dens,min(dens*1.5,.97),w*inside); }
          float graze=1./max(abs(V.y),.10); float a=1.-pow(max(1.-dens,.01),uW*min(graze,2.6)*2.8);
          // Close up the sheets give way to the real rocks and dust.
          a*=mix(.12,1.,smoothstep(1.,8.,dist)); if(a<.002) discard;
          gl_FragColor=vec4(col,a); }`,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    group.add(mesh)
    return mesh
  })
  const behind = sheets(-1), front = sheets(1)
  /** Sheets are drawn far to near, which flips when the camera crosses the plane. Clouds are 1, the glow 2–2.5. */
  const update = (cameraY: number) => { for (const [meshes, order] of [[behind, 0.5], [front, 3]] as const) meshes.forEach((m, i) => { m.renderOrder = order + (cameraY >= 0 ? i : layers - i) * 0.01 }); group.visible = shared.uGrow.value > 0.002 }
  return { group, update, dispose: () => noise.dispose() }
}
