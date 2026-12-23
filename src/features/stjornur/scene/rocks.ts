import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { NOISE, RING } from './glsl'
import { IMPACT_SLOTS, type Shared } from './planet'

/**
 * Asteroid material: the author's rock photo projected from three sides, cyan ore veins, and a
 * dissolve used when a Stjörnur grinds the rock down. `map` keeps the baked UV textures instead.
 */
export function rockMaterial(options: { rock?: THREE.Texture; map?: THREE.Texture; normalMap?: THREE.Texture; ore?: number; heat?: number }) {
  const uniforms = { uOre: { value: options.ore ?? 0 }, uHeat: { value: options.heat ?? 0 }, uErode: { value: 0 }, tRock: { value: options.rock ?? null }, uEnergy: { value: new THREE.Color(world.energy) } }
  const material = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0.04, map: options.map ?? null, normalMap: options.normalMap ?? null, envMapIntensity: 0.55 })
  if (options.normalMap) material.normalScale.set(1.35, 1.35)
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vObj; varying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position; vObjN=normal;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vObj; varying vec3 vObjN; uniform float uOre,uHeat,uErode; uniform sampler2D tRock; uniform vec3 uEnergy; float oreGlow; float burn;`)
      .replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
        float er=fbm(vObj*3.4+4.); burn=0.;
        if(uErode>0.){ float k=er+ (length(vObj)-.6)*-.25; float th=mix(.12,.86,uErode); if(k<th) discard; burn=smoothstep(th+.075,th,k); }
        ${options.map ? 'diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.33))),diffuseColor.rgb,.42)*vec3(1.25,1.38,1.5);' : /* glsl */`
        vec3 bw=pow(abs(normalize(vObjN)),vec3(4.)); bw/=bw.x+bw.y+bw.z; vec3 rk=texture2D(tRock,vObj.zy*.62+.3).rgb*bw.x+texture2D(tRock,vObj.xz*.62+.1).rgb*bw.y+texture2D(tRock,vObj.xy*.62).rgb*bw.z;
        rk=pow(rk,vec3(2.2)); rk=mix(vec3(dot(rk,vec3(.33))),rk,.35)*vec3(.80,.90,1.)*1.15; diffuseColor.rgb=rk;`}
        float vn=1.-abs(2.*fbm(vObj*2.3+9.)-1.); oreGlow=smoothstep(.955,.998,vn)*uOre;`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
        totalEmissiveRadiance+=uEnergy*(oreGlow*1.7+burn*1.1);
        totalEmissiveRadiance+=vec3(3.4,1.05,.22)*uHeat*(.35+smoothstep(.35,.75,fbm(vObj*4.))*1.6);`)
    if (!options.map) shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        { vec3 sx=dFdx(-vViewPosition), sy=dFdy(-vViewPosition); float unit=length(sx)/max(length(dFdx(vObj)),1e-6); float hh=(fbm(vObj*7.)*.9+fbm(vObj*19.)*.35)*.09*unit;
          vec3 r1=cross(sy,normal), r2=cross(normal,sx); float de=dot(sx,r1); normal=normalize(abs(de)*normal-sign(de)*(dFdx(hh)*r1+dFdy(hh)*r2)); }`)
  }
  material.customProgramCacheKey = () => (options.map ? 'rock-uv' : 'rock-tri')
  return { material, uniforms }
}

/**
 * Endless belt of rocks around the camera. Every rock has a home (angle, radius, height) that wraps
 * around the viewer, so a small instance count reads as the whole ring.
 */
export function createBelt(shared: Shared, geometries: THREE.BufferGeometry[], rock: THREE.Texture, count: number) {
  const uCamAngle = { value: 0 }, uShow = { value: 1 }, uFlow = { value: 0 }
  const group = new THREE.Group()
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, tRock: { value: rock }, uCamAngle, uShow, uFlow, uKeep: { value: new THREE.Vector3(...world.creature.position) } },
    vertexShader: /* glsl */`
      attribute vec4 home; attribute vec4 info; uniform float uTime,uCamAngle,uShow,uFlow,uRockAmount; varying vec3 vP,vN,vO; varying float vOre; uniform vec3 uKeep; float clearing(vec3 c){ return smoothstep(1.0,3.4,distance(c,uKeep))*smoothstep(.22,.9,distance(c,cameraPosition)); }
      mat3 rot(vec3 a,float t){ float c=cos(t),s=sin(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
      void main(){ const float W=.85; float an=home.x*W*2.-uFlow*pow(18./home.y,1.5); an=mod(an-uCamAngle+W,2.*W)-W; float edge=smoothstep(W,W*.7,abs(an)); an+=uCamAngle;
        mat3 m=rot(normalize(info.xyz-.5),uTime*(.05+info.w*.25)+info.w*40.); float s=home.w*edge*uShow*step(fract(info.x*7.13),uRockAmount);
        vec3 c=vec3(cos(an)*home.y,home.z,sin(an)*home.y); vec3 p=c+m*position*s*clearing(c); vN=m*normal; vP=p; vO=position+info.xyz*8.; vOre=step(.86,info.w);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`
      ${NOISE} ${RING} uniform sampler2D tRock; uniform vec3 uEnergy; uniform float uRockLight; varying vec3 vP,vN,vO; varying float vOre;
      void main(){ vec3 g=normalize(cross(dFdx(vP),dFdy(vP))); vec3 n=normalize(normalize(vN)+g*.35); vec3 V=normalize(cameraPosition-vP);
        vec3 b=pow(abs(n),vec3(4.)); b/=b.x+b.y+b.z; vec3 k=texture2D(tRock,vO.zy*.5).rgb*b.x+texture2D(tRock,vO.xz*.5).rgb*b.y+texture2D(tRock,vO.xy*.5).rgb*b.z; k=pow(k,vec3(2.2)); k=mix(vec3(dot(k,vec3(.33))),k,.3)*vec3(.8,.92,1.05)*.62*uRockLight;
        float l=max(dot(n,uSun),0.)*planetShadow(vP); vec3 col=k*(l*2.7+vec3(.022,.060,.080)*(1.+pow(clamp(1.-dot(n,V),0.,1.),3.)*4.));
        float vein=smoothstep(.93,.995,1.-abs(2.*fbm(vO*2.1)-1.)); col+=uEnergy*vein*vOre*1.2; gl_FragColor=vec4(col,1.); }`,
  })
  const per = Math.floor(count / geometries.length)
  for (const source of geometries) {
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.index = source.index
    geometry.setAttribute('position', source.getAttribute('position'))
    geometry.setAttribute('normal', source.getAttribute('normal'))
    const home = new Float32Array(per * 4), info = new Float32Array(per * 4)
    for (let i = 0; i < per; i++) {
      const r = world.ring.inner + 0.8 + Math.sqrt(Math.random()) * (world.ring.outer - world.ring.inner - 1.2)
      const size = 0.005 + Math.pow(Math.random(), 12) * 0.05
      home.set([Math.random(), r, (Math.random() + Math.random() - 1) * world.ring.thickness * 1.1, size], i * 4)
      info.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
    }
    geometry.setAttribute('home', new THREE.InstancedBufferAttribute(home, 4))
    geometry.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4))
    geometry.instanceCount = per
    const mesh = new THREE.Mesh(geometry, material)
    mesh.frustumCulled = false
    group.add(mesh)
  }
  return { group, uCamAngle, uShow, uFlow, dispose: () => material.dispose() }
}

/**
 * Pieces of the planet that end up in orbit. `uBorn` (0–1) carries them from the surface to a loose,
 * thick crowd around the equator; `uFlat` presses that crowd into the plane once the ring forms.
 */
export function createSwarm(shared: Shared, geometries: THREE.BufferGeometry[], rock: THREE.Texture, count: number) {
  const uBorn = { value: 0 }, uFlat = { value: 0 }, group = new THREE.Group()
  const material = new THREE.ShaderMaterial({
    uniforms: { ...shared, tRock: { value: rock }, uBorn, uFlat, uKeep: { value: new THREE.Vector3(...world.creature.position) } },
    vertexShader: /* glsl */`
      attribute vec4 home; attribute vec4 info; uniform float uTime,uBorn,uFlat,uRockAmount; varying vec3 vP,vN,vO; varying float vOre; uniform vec3 uKeep; float clearing(vec3 c){ return smoothstep(1.0,3.4,distance(c,uKeep))*smoothstep(.22,.9,distance(c,cameraPosition)); }
      mat3 rot(vec3 a,float t){ float c=cos(t),s=sin(t),o=1.-c; return mat3(o*a.x*a.x+c,o*a.x*a.y+a.z*s,o*a.z*a.x-a.y*s,o*a.x*a.y-a.z*s,o*a.y*a.y+c,o*a.y*a.z+a.x*s,o*a.z*a.x+a.y*s,o*a.y*a.z-a.x*s,o*a.z*a.z+c); }
      void main(){ float k=clamp((uBorn*1.35-info.y*.35)/1.,0.,1.); float q=1.-pow(1.-k,2.2); float an=home.x*6.2832+uTime*.030*pow(18./home.y,1.5)-(1.-q)*1.5;
        float lat=(info.z-.5)*2.2*(1.-q); float r=mix(9.6,home.y,q); float y=mix(sin(lat)*r,home.z*mix(1.,.13,uFlat),smoothstep(.1,1.,q)); float hr=mix(cos(lat)*r,r,q);
        mat3 m=rot(normalize(info.xyz-.5),uTime*(.05+info.w*.3)+info.w*40.); vec3 c=vec3(cos(an)*hr,y,sin(an)*hr); float s=max(home.w,distance(c,cameraPosition)*.0013*(.45+info.x*info.x*1.3))*mix(1.,step(fract(info.x*7.13),uRockAmount),uFlat); vec3 p=c+m*position*s*smoothstep(0.,.12,k)*clearing(c); vN=m*normal; vP=p; vO=position+info.xyz*8.; vOre=step(.72,info.w)*mix(1.,.45,uFlat);
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
    fragmentShader: /* glsl */`
      ${NOISE} ${RING} uniform sampler2D tRock; uniform vec3 uEnergy; uniform float uRockLight,uFlat; varying vec3 vP,vN,vO; varying float vOre;
      void main(){ vec3 g=normalize(cross(dFdx(vP),dFdy(vP))); vec3 n=normalize(normalize(vN)+g*.45); vec3 V=normalize(cameraPosition-vP);
        vec3 b=pow(abs(n),vec3(4.)); b/=b.x+b.y+b.z; vec3 k=texture2D(tRock,vO.zy*.5).rgb*b.x+texture2D(tRock,vO.xz*.5).rgb*b.y+texture2D(tRock,vO.xy*.5).rgb*b.z; k=pow(k,vec3(2.2)); k=mix(vec3(dot(k,vec3(.33))),k,.3)*vec3(.76,.90,1.06)*.62*mix(1.,uRockLight,uFlat);
        float l=max(dot(n,uSun),0.)*planetShadow(vP); vec3 col=k*(l*2.7+vec3(.022,.060,.085)*(1.+pow(clamp(1.-dot(n,V),0.,1.),3.)*4.));
        float vein=smoothstep(.90,.99,1.-abs(2.*fbm(vO*1.9)-1.)); col+=uEnergy*vein*vOre*.8; gl_FragColor=vec4(col,1.); }`,
  })
  const per = Math.floor(count / geometries.length)
  for (const source of geometries) {
    const geometry = new THREE.InstancedBufferGeometry()
    geometry.index = source.index
    geometry.setAttribute('position', source.getAttribute('position')); geometry.setAttribute('normal', source.getAttribute('normal'))
    const home = new Float32Array(per * 4), info = new Float32Array(per * 4)
    for (let i = 0; i < per; i++) {
      const spread = Math.random() + Math.random() + Math.random() - 1.5, r = 12.6 + Math.pow(Math.random(), 0.8) * 13.5
      home.set([Math.random(), r, spread * (1.1 + (r - 12) * 0.09), 0.012 + Math.pow(Math.random(), 9) * 0.075], i * 4)
      info.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4)
    }
    geometry.setAttribute('home', new THREE.InstancedBufferAttribute(home, 4)); geometry.setAttribute('info', new THREE.InstancedBufferAttribute(info, 4))
    geometry.instanceCount = per
    const mesh = new THREE.Mesh(geometry, material); mesh.frustumCulled = false; group.add(mesh)
  }
  return { group, uBorn, uFlat }
}

/** Fine dust that shares the belt's wrap-around trick. */
export function createDust(shared: Shared, belt: { uCamAngle: { value: number }; uFlow: { value: number } }, count: number) {
  const home = new Float32Array(count * 3), info = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    home.set([Math.random(), world.ring.inner + Math.random() * (world.ring.outer - world.ring.inner), (Math.random() + Math.random() + Math.random() - 1.5) * world.ring.thickness * 1.5], i * 3)
    info[i] = Math.random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(home, 3))
  geometry.setAttribute('info', new THREE.BufferAttribute(info, 1))
  const uPixel = { value: 1 }, uShow = { value: 1 }
  const points = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uCamAngle: belt.uCamAngle, uFlow: belt.uFlow, uPixel, uShow },
    vertexShader: /* glsl */`${RING} attribute float info; uniform float uTime,uCamAngle,uFlow,uPixel,uShow; varying float vA; varying float vK;
      void main(){ const float W=.7; float an=position.x*W*2.-uFlow*pow(18./position.y,1.5); an=mod(an-uCamAngle+W,2.*W)-W; float e=smoothstep(W,W*.5,abs(an)); an+=uCamAngle;
        vec3 p=vec3(cos(an)*position.y,position.z+sin(uTime*.3+info*40.)*.02,sin(an)*position.y); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv;
        float d=-mv.z; gl_PointSize=clamp((.006+info*info*.010)*900./d,1.,5.)*uPixel; vK=step(.93,info); vA=e*uShow*(.12+.88*planetShadow(p))*smoothstep(.15,.9,d)*smoothstep(24.,6.,d)*(.10+.32*info); }`,
    fragmentShader: 'uniform vec3 uEnergy; varying float vA; varying float vK; void main(){ float d=length(gl_PointCoord-.5); float a=smoothstep(.5,.1,d); gl_FragColor=vec4(mix(vec3(.62,.76,.86),uEnergy*2.6,vK)*a*vA,1.); }',
  }))
  points.frustumCulled = false
  points.renderOrder = 5
  return { points, uPixel, uShow }
}

type MeteorKind = 'planet' | 'ring'
type Meteor = { active: boolean; kind: MeteorKind; from: THREE.Vector3; to: THREE.Vector3; start: number; duration: number; size: number; mesh: THREE.Mesh; tail: THREE.Mesh; axis: THREE.Vector3 }

/** Falling meteors with burning tails, and the debris each strike throws into orbit. */
export function createMeteors(shared: Shared, geometries: THREE.BufferGeometry[], rock: THREE.Texture, lowPower: boolean) {
  const group = new THREE.Group()
  const hot = rockMaterial({ rock, heat: 1 })
  const plane = new THREE.PlaneGeometry(1, 1, 1, 24)
  const tailMaterial = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uTime: shared.uTime, uHead: { value: new THREE.Vector3() }, uDir: { value: new THREE.Vector3() }, uLen: { value: 4 }, uWid: { value: 0.6 }, uFade: { value: 1 }, uSeed: { value: Math.random() * 50 } },
    vertexShader: /* glsl */`uniform vec3 uHead,uDir; uniform float uLen,uWid; varying vec2 vQ;
      void main(){ float s=uv.y; vec3 c=uHead-uDir*(s*uLen-uWid*.55); vec3 side=normalize(cross(uDir,cameraPosition-c)); vQ=vec2(uv.x*2.-1.,s); gl_Position=projectionMatrix*viewMatrix*vec4(c+side*vQ.x*uWid*(1.+s*.9),1.); }`,
    fragmentShader: /* glsl */`${NOISE} uniform float uTime,uFade,uSeed,uLen; varying vec2 vQ;
      void main(){ float s=vQ.y; float n=fbm(vec3(vQ.x*2.2,s*uLen*1.1-uTime*5.5,uSeed+uTime*.8)); float n2=fbm(vec3(vQ.x*5.,s*uLen*2.6-uTime*9.,uSeed+9.));
        float w=mix(.40,.95,pow(s,.55)); float x=abs(vQ.x+(n-.5)*.75*s)/w; float body=smoothstep(1.,.15,x)*smoothstep(0.,.045,s);
        float fire=body*smoothstep(1.,.0,s*1.55+(.5-n)*.9); float smoke=body*smoothstep(1.02,.25,s+(.5-n)*.5)*smoothstep(.06,.42,s);
        vec3 col=mix(vec3(1.9,.34,.05),vec3(6.5,3.6,1.35),smoothstep(.45,1.,fire*(.55+n2)))*fire*fire*1.35; col+=vec3(.075,.062,.058)*smoke*(.6+n2);
        gl_FragColor=vec4(col*uFade,clamp(smoke*.55+fire*.35,0.,1.)*uFade); }`,
  })
  const pool: Meteor[] = Array.from({ length: 18 }, (_, i) => {
    const mesh = new THREE.Mesh(geometries[i % geometries.length], hot.material)
    const tail = new THREE.Mesh(plane, tailMaterial())
    tail.frustumCulled = false; tail.renderOrder = 6
    mesh.visible = tail.visible = false
    group.add(mesh, tail)
    return { active: false, kind: 'planet', from: new THREE.Vector3(), to: new THREE.Vector3(), start: 0, duration: 2, size: 0.3, mesh, tail, axis: new THREE.Vector3().randomDirection() }
  })
  let nextMeteor = 0, nextImpact = 0, nextHit = 0

  // Debris: most falls back to the ground, about a third keeps going and joins the ring.
  const perSlot = lowPower ? 130 : 340
  const seeds = new Float32Array(IMPACT_SLOTS * perSlot * 4), slots = new Float32Array(IMPACT_SLOTS * perSlot)
  for (let i = 0; i < slots.length; i++) { slots[i] = i % IMPACT_SLOTS; seeds.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4) }
  const debrisGeometry = new THREE.BufferGeometry()
  debrisGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(slots.length * 3), 3))
  debrisGeometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 4))
  debrisGeometry.setAttribute('slot', new THREE.BufferAttribute(slots, 1))
  const uPixel = { value: 1 }
  const debris = new THREE.Points(debrisGeometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uPixel },
    vertexShader: /* glsl */`attribute vec4 seed; attribute float slot; uniform vec4 uImpacts[${IMPACT_SLOTS}]; uniform float uTime,uPixel; varying vec4 vC; uniform vec3 uEnergy;
      void main(){ vec4 I=uImpacts[int(slot+.5)]; float a=uTime-I.w; vec3 d=I.xyz; vec3 t=normalize(cross(d,vec3(.13,1.,.21))), b=cross(d,t); float ph=seed.x*6.2832; vec3 o=t*cos(ph)+b*sin(ph);
        bool orbit=seed.w>.66; vec3 p; float A=0.; float life;
        if(orbit){ life=7.+seed.y*4.; float k=clamp(a/life,0.,1.); float an=atan(d.z,d.x)+(seed.x-.5)*1.5; float r=14.5+seed.z*9.; vec3 e=vec3(cos(an)*r,(seed.y-.5)*.4,sin(an)*r); vec3 c=d*(15.+seed.y*5.)+o*2.2; float q=1.-pow(1.-k,1.9);
          p=mix(mix(d*10.02,c,q),mix(c,e,q),q); A=smoothstep(0.,.03,k)*smoothstep(1.,.75,k)*.95; }
        else { life=1.6+seed.y*2.6; float sp=1.2+seed.z*seed.z*4.6; sp*=.42; p=d*10.08+(d*sp*(.6+seed.y*.8)+o*sp*.55)*a*exp(-a*.22)-d*a*a*.30; A=smoothstep(life,life*.25,a)*.7; if(length(p)<9.98) A=0.; }
        if(a<0.||a>life) A=0.; vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; float s=(orbit?.026:.024)*(.35+seed.y*seed.z*1.5);
        gl_PointSize=A>0.?clamp(s*1200./-mv.z,1.,7.)*uPixel:0.; vec3 fire=mix(vec3(3.4,2.0,1.1),vec3(.45,.36,.34),smoothstep(.2,1.5,a)); vC=vec4(orbit?mix(fire,uEnergy*2.4,smoothstep(.15,1.,a)):fire,A); }`,
    fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC.rgb*vC.a*smoothstep(.5,.08,d),1.); }',
  }))
  debris.frustumCulled = false; debris.renderOrder = 6
  group.add(debris)

  // The larger fragments: ore-bearing rocks on the same arcs.
  const orePer = lowPower ? 5 : 11
  const ore = rockMaterial({ rock, ore: 1 })
  const oreMesh = new THREE.InstancedMesh(geometries[1], ore.material, orePer * IMPACT_SLOTS)
  oreMesh.frustumCulled = false
  const oreSeeds = Array.from({ length: orePer * IMPACT_SLOTS }, () => ({ a: Math.random(), b: Math.random(), c: Math.random(), axis: new THREE.Vector3().randomDirection() }))
  group.add(oreMesh)

  // Impact flash sprites.
  const flashes = Array.from({ length: IMPACT_SLOTS }, () => {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.); m.xy+=position.xy*length(modelMatrix[0].xyz); gl_Position=projectionMatrix*m; }',
      fragmentShader: 'varying vec2 q; uniform float uA; void main(){ float d=length(q); float g=exp(-d*d*9.)*1.6+pow(max(1.-d,0.),3.)*.5; g*=smoothstep(1.,.7,d); gl_FragColor=vec4(mix(vec3(1.5,.75,.32),vec3(2.1,1.9,1.6),exp(-d*6.))*g*uA,1.); }',
    }))
    s.visible = false; s.renderOrder = 7; group.add(s)
    return { mesh: s, start: -99 }
  })

  const v = new THREE.Vector3(), w = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3()
  const matrix = new THREE.Matrix4(), quaternion = new THREE.Quaternion(), scale = new THREE.Vector3()

  const launch = (kind: MeteorKind, target: THREE.Vector3, time: number, approach?: THREE.Vector3) => {
    const m = pool[nextMeteor++ % pool.length]
    m.active = true; m.kind = kind; m.start = time; m.to.copy(target)
    m.duration = world.meteor.flight * (0.85 + Math.random() * 0.4)
    m.size = 0.05 + Math.random() * 0.06
    if (approach) m.from.copy(approach)
    else {
      const out = kind === 'planet' ? v.copy(target).normalize() : v.set(target.x, 0, target.z).normalize().multiplyScalar(0.55).setY(target.y >= 0 ? 0.9 : 0.9)
      m.from.copy(target).addScaledVector(out, 13).addScaledVector(w.randomDirection(), 7)
      if (m.from.y < target.y + 3) m.from.y = target.y + 3 + Math.random() * 3
    }
    if (kind === 'ring') {
      // Comes in low from outside and ploughs through the dust almost along the plane.
      const an = Math.atan2(target.z, target.x), turn = (Math.random() < 0.5 ? -1 : 1) * (0.35 + Math.random() * 0.3)
      m.from.set(Math.cos(an + turn) * 34, 1.6 + Math.random() * 1.8, Math.sin(an + turn) * 34); m.duration *= 1.25
      m.size = 0.09 + Math.random() * 0.05
      w.subVectors(m.to, m.from).setY(0).normalize()
      // It does not arrive as one clean bullet: smaller pieces travel with it and burn out earlier.
      for (let i = 0; i < 4; i++) {
        const f = pool[nextMeteor++ % pool.length], late = 0.04 + Math.random() * 0.22
        f.active = true; f.kind = 'ring'; f.start = time + late; f.duration = m.duration * (0.82 + Math.random() * 0.22); f.size = 0.02 + Math.random() * 0.035
        c.randomDirection().multiplyScalar(0.55).setY(c.y * 0.35)
        f.from.copy(m.from).add(c); f.to.copy(m.to).addScaledVector(c, 1.9).addScaledVector(w, -1.2 - Math.random() * 2.5)
      }
      // The wake starts when the rock reaches the outer edge.
      shared.uRingHits.value[nextHit++ % IMPACT_SLOTS].set(m.to.x, m.to.z, Math.atan2(w.z, w.x), time + m.duration * 0.45)
    }
  }

  const update = (time: number) => {
    for (const m of pool) {
      if (!m.active) { m.mesh.visible = m.tail.visible = false; continue }
      const k = (time - m.start) / m.duration
      if (k < 0) { m.mesh.visible = m.tail.visible = false; continue }
      if (k >= 1) {
        m.active = false
        const flash = flashes[nextImpact % IMPACT_SLOTS]
        flash.start = m.kind === 'planet' ? time : -99; flash.mesh.position.copy(m.to).multiplyScalar(1.018)
        if (m.kind === 'planet') shared.uImpacts.value[nextImpact++ % IMPACT_SLOTS].set(...v.copy(m.to).normalize().toArray(), time)
        else { nextImpact++ }
        continue
      }
      const q = m.kind === 'planet' ? 1 - Math.pow(1 - k, 1.35) : k
      const position = m.mesh.position.lerpVectors(m.from, m.to, q)
      m.mesh.scale.setScalar(m.size)
      m.mesh.quaternion.setFromAxisAngle(m.axis, time * 2.2)
      const u = (m.tail.material as THREE.ShaderMaterial).uniforms
      u.uHead.value.copy(position); u.uDir.value.copy(v.subVectors(m.to, m.from).normalize())
      // In empty space it is only a dark rock with a thin trail; it catches fire where there is matter to burn in.
      const r = position.length(), dense = m.kind === 'planet' ? 1 - THREE.MathUtils.smoothstep(r, 10.6, 12.6) : (1 - THREE.MathUtils.smoothstep(Math.hypot(position.x, position.z), world.ring.outer - 3, world.ring.outer + 0.5)) * (1 - THREE.MathUtils.smoothstep(k, 0.8, 1) * 0.95)
      u.uLen.value = 0.7 + 2.3 * dense; u.uWid.value = m.size * (1.2 + 1.5 * dense); u.uFade.value = Math.min(1, k * 5) * (0.10 + (m.kind === 'ring' ? 0.42 : 0.9) * dense)
      if (m.kind === 'ring') m.mesh.scale.setScalar(m.size * (1 - THREE.MathUtils.smoothstep(k, 0.6, 1)))
      m.mesh.visible = m.tail.visible = true
    }
    for (const f of flashes) {
      const a = time - f.start
      f.mesh.visible = a >= 0 && a < 1.2
      if (f.mesh.visible) { f.mesh.scale.setScalar(1.9 + a * 1.6); (f.mesh.material as THREE.ShaderMaterial).uniforms.uA.value = Math.exp(-a * 5) * 2.4 }
    }
    for (let i = 0; i < oreSeeds.length; i++) {
      const slot = shared.uImpacts.value[i % IMPACT_SLOTS], s = oreSeeds[i], life = 9 + s.b * 4, k = (time - slot.w) / life
      if (k <= 0 || k >= 1) { matrix.makeScale(0, 0, 0); oreMesh.setMatrixAt(i, matrix); continue }
      v.set(slot.x, slot.y, slot.z)
      const an = Math.atan2(v.z, v.x) + (s.a - 0.5) * 1.3, r = 15 + s.c * 8.5, q = 1 - Math.pow(1 - k, 1.9)
      e.set(Math.cos(an) * r, (s.b - 0.5) * 0.4, Math.sin(an) * r)
      c.copy(v).multiplyScalar(15.5 + s.b * 4).addScaledVector(s.axis, 1.7)
      w.copy(v).multiplyScalar(10).multiplyScalar((1 - q) * (1 - q)).addScaledVector(c, 2 * q * (1 - q)).addScaledVector(e, q * q)
      quaternion.setFromAxisAngle(s.axis, time * (0.6 + s.a))
      matrix.compose(w, quaternion, scale.setScalar((0.012 + s.c * s.b * 0.045) * Math.min(1, k * 14, (1 - k) * 6)))
      oreMesh.setMatrixAt(i, matrix)
    }
    oreMesh.instanceMatrix.needsUpdate = true
  }
  /** Strike without a flight, for the close-up that starts at the moment of impact. */
  const strike = (point: THREE.Vector3, time: number) => {
    shared.uImpacts.value[nextImpact++ % IMPACT_SLOTS].set(...v.copy(point).normalize().toArray(), time)
  }
  /** The close-up brings its own rocks; the generic sparks and chunks of a strike stay hidden there. */
  const setDebris = (visible: boolean) => { debris.visible = oreMesh.visible = visible }
  return { group, launch, strike, setDebris, update, uPixel }
}
