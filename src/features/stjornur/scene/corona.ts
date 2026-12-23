import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { NOISE } from './glsl'
import type { Shared } from './planet'

/**
 * Energy escaping from the planet, uneven like the near surface of a star: magnetic loops made of
 * fine threads, gas wisps (the author's texture from Prologue Rendering 1) and drifting sparks.
 * All of it is brightest at the limb and faint across the face.
 */
export function createCorona(shared: Shared, gas: THREE.Texture, lowPower: boolean) {
  const R = world.planet.radius, group = new THREE.Group()
  const uPower = { value: 1 }, uPixel = { value: 1 }
  let seed = 137
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
  const direction = (out: THREE.Vector3) => { const z = rand() * 2 - 1, a = rand() * Math.PI * 2, s = Math.sqrt(1 - z * z); return out.set(Math.cos(a) * s, z, Math.sin(a) * s) }

  const regions = Array.from({ length: world.corona.regions }, () => {
    const n = direction(new THREE.Vector3()), t = direction(new THREE.Vector3()).cross(n).normalize()
    return { n, t, b: new THREE.Vector3().crossVectors(n, t), span: 0.05 + rand() ** 1.8 * 0.2, power: 0.35 + rand() * 0.9 }
  })
  const near = (r: (typeof regions)[number], x: number, y: number, out: THREE.Vector3) => out.copy(r.n).addScaledVector(r.t, x).addScaledVector(r.b, y).normalize()

  // ── Loops ──
  const per = lowPower ? 14 : 30, count = regions.length * per, segments = 40
  const ribbon = new THREE.InstancedBufferGeometry()
  { const p: number[] = [], index: number[] = []
    for (let i = 0; i <= segments; i++) p.push(i / segments, -1, 0, i / segments, 1, 0)
    for (let i = 0; i < segments; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
    ribbon.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); ribbon.setIndex(index) }
  const from = new Float32Array(count * 3), to = new Float32Array(count * 3), info = new Float32Array(count * 4), v = new THREE.Vector3()
  for (let i = 0; i < count; i++) {
    const r = regions[i % regions.length], j = 0.32 * r.span, spread = (rand() - 0.5) * r.span * 1.7, reach = r.span * (0.55 + rand() * 0.75)
    near(r, -reach + (rand() - 0.5) * j, spread + (rand() - 0.5) * j, v).toArray(from, i * 3)
    near(r, reach + (rand() - 0.5) * j, spread * (0.4 + rand()) + (rand() - 0.5) * j, v).toArray(to, i * 3)
    info.set([Math.min(reach * R * (0.35 + rand() * 0.75), 0.75 + rand() * 0.5), rand(), r.power * (0.3 + rand() * 0.9), rand()], i * 4)
  }
  ribbon.setAttribute('from', new THREE.InstancedBufferAttribute(from, 3)); ribbon.setAttribute('to', new THREE.InstancedBufferAttribute(to, 3)); ribbon.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4))
  ribbon.instanceCount = count
  const loops = new THREE.Mesh(ribbon, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uPower },
    vertexShader: /* glsl */`attribute vec3 from,to; attribute vec4 info; uniform float uTime; varying vec4 vI; varying vec2 vQ; varying float vL;
      vec3 at(float t){ float arch=pow(max(4.*t*(1.-t),0.),.72); float breathe=.8+.2*sin(uTime*(.16+info.y*.2)+info.w*40.); vec3 d=normalize(mix(from,to,t)); vec3 s=normalize(cross(to-from,d));
        d+=s*(sin(t*(5.+info.y*7.)+info.w*30.+uTime*.21)*.016+sin(t*17.+info.y*50.-uTime*.33)*.005)*arch; return normalize(d)*(${R.toFixed(1)}-.03+info.x*arch*breathe); }
      void main(){ float t=position.x; vec3 p=at(t), q=at(min(t+.02,1.))-at(max(t-.02,0.)); vec3 V=cameraPosition-p; float dist=length(V); V/=dist; vec3 side=normalize(cross(q,V)); float w=max(.010+.014*info.y,dist*.00075); p+=side*position.y*w;
        vI=info; vQ=vec2(t,position.y); vec3 n=normalize(p); float f=max(1.-abs(dot(n,V)),0.); vL=.035+.965*pow(f,5.); vL*=min(1.,(.010+.014*info.y)/w*1.5); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`uniform float uTime,uPower; varying vec4 vI; varying vec2 vQ; varying float vL;
      void main(){ float t=vQ.x; float edge=pow(max(1.-abs(vQ.y),0.),1.5); float flow=pow(.5+.5*sin(t*(6.+vI.y*16.)-uTime*(.5+vI.w*1.1)+vI.w*60.),3.); float life=smoothstep(.15,.75,.5+.5*sin(uTime*(.10+vI.y*.14)+vI.w*90.));
        float foot=mix(1.,.42,pow(4.*t*(1.-t),.6)); vec3 c=mix(vec3(.03,.24,.62),vec3(.34,.86,1.),clamp(flow*.8+foot*.3,0.,1.)); gl_FragColor=vec4(c*edge*(.16+1.25*flow)*foot*(.25+life)*vI.z*vL*uPower,1.); }`,
  }))
  loops.frustumCulled = false; loops.renderOrder = 2.4

  // ── Wisps: gas lying along the limb ──
  const wispCount = lowPower ? 90 : 190, quad = new THREE.InstancedBufferGeometry()
  quad.index = new THREE.PlaneGeometry(1, 1, 8, 1).index; quad.setAttribute('position', new THREE.PlaneGeometry(1, 1, 8, 1).getAttribute('position'))
  const home = new Float32Array(wispCount * 3), look = new Float32Array(wispCount * 4)
  for (let i = 0; i < wispCount; i++) {
    if (i % 2) near(regions[i % regions.length], (rand() - 0.5) * 0.4, (rand() - 0.5) * 0.4, v); else direction(v)
    v.toArray(home, i * 3); look.set([rand(), rand(), 0.35 + rand() ** 1.6 * 0.9, Math.floor(rand() * 6)], i * 4)
  }
  quad.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3)); quad.setAttribute('look', new THREE.InstancedBufferAttribute(look, 4)); quad.instanceCount = wispCount
  const wisps = new THREE.Mesh(quad, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uPower, tGas: { value: gas } },
    vertexShader: /* glsl */`attribute vec3 home; attribute vec4 look; uniform float uTime; varying vec2 vQ; varying vec4 vI; varying float vL;
      void main(){ vec3 n=home, V=normalize(cameraPosition-n*${R.toFixed(1)}); vec3 t=normalize(cross(V,n)); float s=look.z; vec2 size=vec2(5.4,1.7)*s*(.9+.1*sin(uTime*.2+look.x*30.)); vec2 q=position.xy;
        float a=q.x*size.x/${R.toFixed(1)}; vec3 up=normalize(n*cos(a)+t*sin(a)); vec3 p=up*(${R.toFixed(1)}+(q.y+.26)*size.y); vQ=vec2(look.y>.5?q.x+.5:.5-q.x,q.y+.5); vI=look; vL=pow(max(1.-abs(dot(n,V)),0.),7.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`${NOISE} uniform sampler2D tGas; uniform float uTime,uPower; varying vec2 vQ; varying vec4 vI; varying float vL;
      void main(){ if(vL<.01) discard; vec2 w=vec2(vnoise(vec3(vQ*4.,uTime*.10+vI.x*50.)),vnoise(vec3(vQ*4.+9.,uTime*.10+vI.x*50.)))-.5; vec2 q=clamp(vQ+w*vec2(.05,.12),.01,.99);
        vec2 cell=vec2(mod(vI.w,2.),floor(vI.w*.5)); vec3 g=texture2D(tGas,vec2((cell.x+q.x)*.5,1.-(cell.y+1.-q.y)/3.)).rgb; g=pow(g,vec3(1.7)); float e=smoothstep(0.,.12,vQ.x)*smoothstep(1.,.88,vQ.x)*smoothstep(0.,.1,vQ.y)*smoothstep(1.,.8,vQ.y);
        gl_FragColor=vec4(mix(g,vec3(dot(g,vec3(.4)))*vec3(.35,.85,1.1),.35)*e*vL*1.5*uPower,1.); }`,
  }))
  wisps.frustumCulled = false; wisps.renderOrder = 2.3

  // ── Sparks lifted along the field ──
  const sparks = lowPower ? 5000 : 20000, position = new Float32Array(sparks * 3), drift = new Float32Array(sparks * 4)
  for (let i = 0; i < sparks; i++) {
    const r = regions[Math.floor(rand() * regions.length)]
    if (rand() < 0.62) near(r, (rand() + rand() - 1) * r.span * 2.2, (rand() + rand() - 1) * r.span * 2.2, v); else direction(v)
    v.toArray(position, i * 3); drift.set([rand(), rand(), rand(), rand()], i * 4)
  }
  const cloud = new THREE.BufferGeometry()
  cloud.setAttribute('position', new THREE.BufferAttribute(position, 3)); cloud.setAttribute('drift', new THREE.BufferAttribute(drift, 4))
  const points = new THREE.Points(cloud, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uPower, uPixel },
    vertexShader: /* glsl */`attribute vec4 drift; uniform float uTime,uPower,uPixel; varying vec3 vC;
      void main(){ float k=fract(uTime*(.018+drift.x*.035)+drift.y); vec3 n=position; vec3 a=normalize(cross(n,vec3(.31,1.,.17))), b=cross(n,a); float s=drift.z*6.283+k*3.2; n=normalize(n+(a*cos(s)+b*sin(s))*(.012+.05*k)+a*.05*k*(drift.w-.5));
        float top=.15+pow(drift.w,4.)*1.7; vec3 p=n*(${R.toFixed(1)}+k*(1.55-.55*k)*top); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; vec3 V=normalize(cameraPosition-p); float limb=.05+.95*pow(max(1.-abs(dot(n,V)),0.),3.);
        float size=(.012+.03*pow(drift.x,3.)); float px=size*1000./-mv.z; gl_PointSize=clamp(px,1.2,7.)*uPixel; float tw=.6+.4*sin(uTime*(1.+drift.z*2.)+drift.y*80.);
        vC=mix(vec3(.12,.50,.95),vec3(.6,.97,1.),drift.x)*smoothstep(0.,.08,k)*pow(1.-k,1.3)*limb*tw*min(1.,px/1.2)*1.5*uPower; }`,
    fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.05,d),1.); }',
  }))
  points.frustumCulled = false; points.renderOrder = 2.5
  group.add(wisps, loops, points)
  return { group, uPower, uPixel }
}
