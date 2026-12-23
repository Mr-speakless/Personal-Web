import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { RING } from './glsl'
import { IMPACT_SLOTS, type Shared } from './planet'
import { RING_LOOK } from './ringLook'

const random = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }

/** Tiling 3D noise: smooth fractal noise in red, billows (inverted cell noise) in green. */
function dustNoise() {
  const n = 64, rand = random(91), data = new Uint8Array(n * n * n * 2), smooth = (f: number) => f * f * (3 - 2 * f)
  const octaves = [4, 8, 16].map((c) => ({ c, v: Array.from({ length: c ** 3 }, rand), p: Float32Array.from({ length: c ** 3 * 3 }, rand) }))
  for (let z = 0, o = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, o += 2) {
    let soft = 0, puff = 0, amp = 0.57
    for (const { c, v, p } of octaves) {
      const px = (x / n) * c, py = (y / n) * c, pz = (z / n) * c, i = Math.floor(px), j = Math.floor(py), k = Math.floor(pz), fx = smooth(px - i), fy = smooth(py - j), fz = smooth(pz - k)
      let near = 9
      for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const id = ((k + dz + c) % c) * c * c + ((j + dy + c) % c) * c + ((i + dx + c) % c)
        if (dx >= 0 && dy >= 0 && dz >= 0) soft += amp * v[id] * (dx ? fx : 1 - fx) * (dy ? fy : 1 - fy) * (dz ? fz : 1 - fz)
        near = Math.min(near, (i + dx + p[id * 3] - px) ** 2 + (j + dy + p[id * 3 + 1] - py) ** 2 + (k + dz + p[id * 3 + 2] - pz) ** 2)
      }
      puff += amp * (1 - Math.min(1, Math.sqrt(near)))
      amp *= 0.5
    }
    data[o] = 255 * Math.min(1, Math.max(0, (soft - 0.5) * 1.9 + 0.5)); data[o + 1] = 255 * Math.min(1, Math.max(0, (puff - 0.5) * 1.5 + 0.5))
  }
  const texture = new THREE.Data3DTexture(data, n, n, n)
  texture.format = THREE.RGFormat
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.magFilter = THREE.LinearFilter; texture.minFilter = THREE.LinearMipmapLinearFilter; texture.generateMipmaps = true
  texture.needsUpdate = true
  return texture
}

const QUAD = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }'

/**
 * Fine dust that hangs around the ringlets, as a real volume: a ray is marched through it, shaded by the
 * dust between it and the sun. It is thin where the ring is in focus and thickens towards the camera, glows
 * with the energy left close to the planet, and drifts off as dark powder on the outside. It has no rings of
 * its own. Drawn into a small buffer after the scene, stopped at the scene's depth, and laid over it.
 */
export function createHaze(shared: Shared, steps: number) {
  const { inner, outer, haze } = world.ring
  const noise = dustNoise(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.PlaneGeometry(2, 2)
  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false })
  const mixed = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
  mixed.texture.generateMipmaps = true; mixed.texture.minFilter = THREE.LinearMipmapLinearFilter
  const uDepth = { value: null as THREE.Texture | null }, uRange = { value: new THREE.Vector2(0.05, 900) }
  const uniforms = { ...shared, tNoise: { value: noise }, tDepth: uDepth, uRange, uOrigin: { value: Math.atan2(world.creature.position[2], world.creature.position[0]) }, uEye: { value: new THREE.Vector3() }, uInv: { value: new THREE.Matrix4() }, uWorld: { value: new THREE.Matrix4() }, uPx: { value: 0.001 } }
  const material = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms, vertexShader: QUAD,
    fragmentShader: /* glsl */`
      ${RING} ${RING_LOOK}
      precision highp sampler3D; uniform sampler3D tNoise; uniform sampler2D tDepth; uniform vec2 uRange; uniform vec3 uEye,uEnergy; uniform mat4 uInv,uWorld; uniform float uTime,uOrigin,uPx; uniform vec4 uRingHits[${IMPACT_SLOTS}]; varying vec2 vUv;
      const float TAU=6.2831853, R0=${inner.toFixed(2)}, R1=${outer.toFixed(2)}, SPAN=${(outer - inner).toFixed(2)};
      // Noise laid along the orbit: f sets the size across the ring, m how many times it repeats around it.
      vec2 grain(vec3 p,float f,float m,float d){ return textureLod(tNoise,vec3(p.xy*f,p.z*m),max(log2(max(d*uPx*64.*f,1e-4)),0.)).rg; }
      // Everything that is known about one point of the haze.
      struct Dust { float dens; float tone; float x; float cloud; float vein; float front; };
      // Level 0: enough to cast shade, 1: seen by the eye.
      Dust dustAt(vec3 p,float dist,int level){ Dust o; float r=length(p.xz), x=(r-R0)/SPAN; o.x=x; o.dens=0.; o.tone=.5; o.cloud=.5; o.vein=0.; o.front=0.;
        if(x<-.06||x>1.16) return o; float ang=atan(p.z,p.x);
        vec3 q=vec3(r-R0,p.y*1.25,(ang+uTime*${world.ring.radPerSecond.toFixed(4)}-(r-R0)*.035)/TAU);
        vec2 big=grain(q,.045,around(3.),dist), mid=grain(q+vec3(3.1,1.7,.3),.115,around(8.),dist);
        float env=smoothstep(-.04,.12,x+(mid.r-.5)*.08)*(1.-smoothstep(.66,1.12,x+(big.r-.5)*.24)); float bank=smoothstep(.22,.78,big.g*.5+mid.g*.5); o.cloud=bank;
        float tall=uHazeT*(.40+.95*bank)*sqrt(env)+.01, h=abs(p.y-(big.r-.5)*.35*smoothstep(.1,.9,x))/tall; if(h>1.) return o;
        vec2 fin=level>0?grain(q+vec3(1.3,5.9,.7),.31,around(19.),dist):vec2(.5);
        // Thin over the middle of the picture, where the ringlets are in focus; thick in front of it.
        float near=smoothstep(.12,.50,1.-dist/length(uEye));
        // It is raised by the ringlets below, so it leaves the gaps open.
        float below=textureLod(uRing,vec2(clamp(x+(big.r-.5)*.02,.001,.999),.5),mix(4.5,7.5,near)).a;
        o.dens=mix(.42,smoothstep(.26,.78,big.r*.30+mid.g*.36+fin.g*.34),uHazePuff)*env*(1.-h*h)*mix(mix(.12,1.,smoothstep(.10,.75,below)),1.,max(smoothstep(.12,.0,x),near*smoothstep(.55,.95,x)))*mix(uHazeMid,uHazeFront,near)*mix(1.25,1.,smoothstep(0.,.3,x)); o.tone=.40*mid.r+.60*fin.r; o.vein=smoothstep(.70,.97,1.-abs(2.*mix(mid.r,fin.r,.45)-1.));
        // Growth: the same front as the ringlets, a little ahead of them.
        float da0=ang-uOrigin, trail=abs(atan(sin(da0),cos(da0)))/3.1416, g0=.50*trail+.30*abs(x-.42)+.26*(big.r*.6+mid.g*.4), grown=smoothstep(g0,g0+.20,uGrow*1.25); o.dens*=grown;
        o.front=grown*(1.-smoothstep(g0+.10,g0+.42,uGrow*1.25))*(1.-smoothstep(.85,1.,uGrow)); return o; }
      void main(){ vec4 q=uInv*vec4(vUv*2.-1.,1.,1.); vec3 ray=normalize((uWorld*vec4(q.xyz/q.w,0.)).xyz), fwd=normalize(-uWorld[2].xyz); gl_FragColor=vec4(0.);
        // Part of the ray inside the slab and inside the outer rim.
        float TOP=uHazeT*1.5+.22; float iy=1./(abs(ray.y)<1e-5?1e-5:ray.y); float t0=(-TOP-uEye.y)*iy, t1=(TOP-uEye.y)*iy; float from=max(min(t0,t1),0.), to=max(t0,t1);
        float A=dot(ray.xz,ray.xz), B=dot(uEye.xz,ray.xz), C=dot(uEye.xz,uEye.xz)-R1*R1*1.02, D=B*B-A*C; if(D<=0.) discard; D=sqrt(D); from=max(from,(-B-D)/A); to=min(to,(-B+D)/A);
        float z=textureLod(tDepth,vUv,0.).r; float solid=uRange.x*uRange.y/(uRange.y-z*(uRange.y-uRange.x))/max(dot(ray,fwd),.05); to=min(to,solid);
        if(to<=from) discard;
        // Skip the empty hole around the planet.
        float C2=dot(uEye.xz,uEye.xz)-R0*R0*.985, D2=B*B-A*C2, h0=1e9, h1=1e9; if(D2>0.){ D2=sqrt(D2); h0=(-B-D2)/A; h1=(-B+D2)/A; }
        float gap=max(min(to,h1)-max(from,h0),0.); if(D2<=0.) gap=0.; float len=to-from-gap; if(len<=.001) discard;
        const int N=${steps}; float st=len/float(N); vec3 jq=fract(vec3(gl_FragCoord.xyx)*.1031); jq+=dot(jq,jq.yzx+33.33); float j=fract((jq.x+jq.y)*jq.z); float light=1.; vec3 sum=vec3(0.);
        // The closer the camera, the more of the ring is foreground, so there is less haze and the lines stay visible.
        float thin=mix(.20,1.,smoothstep(24.,56.,length(uEye)));
        float fwdS=max(dot(ray,uSun),0.), phase=.62+1.9*pow(fwdS,6.)+.35*pow(max(-dot(ray,uSun),0.),2.);
        for(int i=0;i<N;i++){ float t=from+(float(i)+j)*st; if(gap>0.&&t>max(from,h0)) t+=gap; vec3 p=uEye+ray*t; Dust d=dustAt(p,t,1); if(d.dens<.012) continue;
          // Right in front of the lens it thins out and loses its glow, or it would cover the ringlets.
          float close=smoothstep(.25,.75,1.-t/length(uEye)); float dens=d.dens*mix(.06,1.,smoothstep(2.,16.,t))*thin; float inside=1.-smoothstep(.0,uReach*1.35,d.x);
          // Two looks towards the sun give the banks a lit side and a shaded side.
          float s1=dustAt(p+uSun*.30,t+3.,0).dens, s2=dustAt(p+uSun*1.0,t+8.,0).dens; float open=exp(-(s1*1.9+s2*2.6)); float sunlit=planetShadow(p);
          vec3 kc=ringTint(d.x)*.19*uHazeBright*mix(.9,.55+1.3*d.tone*d.tone,uHazePuff);
          vec3 c=kc*(sunlit*(open*3.6+.10)*phase+vec3(.030,.062,.085));
          // Energy: a full glow at the inner rim, then only veins and embers, then nothing.
          float pulse=.75+.25*sin(uTime*.4+d.cloud*17.+atan(p.z,p.x)*3.); float ember=d.vein*d.vein*smoothstep(.40,.72,d.cloud); c+=uHazeGlow*uGlowCol*vec3(.35,.92,1.12)*(pow(inside,2.4)*(.08+.50*d.cloud*d.cloud+.70*d.vein)+uSpots*ember*(.12+1.5*inside*inside)*smoothstep(1.,.55,d.x))*pulse+uHazeGlow*uGlowCol*vec3(.5,.9,1.)*pow(inside,3.)*exp(-abs(p.y)*3.)*.07+uEnergy*d.front*.7*d.vein; c=mix(c,kc*(sunlit*(open*3.0+.10)*phase+vec3(.030,.062,.085))+(c-kc)*.12,close*.8);
          for(int k=0;k<${IMPACT_SLOTS};k++){ float a=uTime-uRingHits[k].w; if(a<0.||a>6.) continue; vec2 hd=vec2(cos(uRingHits[k].z),sin(uRingHits[k].z)), rel=p.xz-uRingHits[k].xy; float al=dot(rel,hd)+8.5, run=min(a*7.,8.5); float w=length(vec3(rel+hd*(8.5-clamp(al,0.,run)),p.y*1.3)), lag=max(a-max(al,0.)/7.,0.);
            // The rock ploughs a tunnel: it glows hot for a moment, opens, and keeps a trace of energy.
            float core=exp(-w*w*(9./(1.+lag*1.6)))*step(-.4,al); c+=mix(vec3(6.,2.3,.7),uEnergy*2.2,smoothstep(.10,1.1,lag))*core*exp(-lag*1.1)*(.35+d.vein); dens*=1.-core*smoothstep(.15,.6,lag)*exp(-lag*.5)*.85; }
          float al=1.-exp(-dens*st*3.2); sum+=light*al*c; light*=1.-al; if(light<.015) break; }
        gl_FragColor=vec4(min(sum,vec3(20.)),1.-light); }`,
  })
  const compose = new THREE.ShaderMaterial({
    depthFunc: THREE.AlwaysDepth, depthWrite: true, vertexShader: QUAD,
    uniforms: { tScene: { value: null as THREE.Texture | null }, tRing: { value: target.texture }, tDepth: uDepth, uTexel: { value: new THREE.Vector2() } },
    // A small filter removes the grain of the march; the depth goes along so that sprites can follow.
    fragmentShader: /* glsl */`uniform sampler2D tScene,tRing,tDepth; uniform vec2 uTexel; varying vec2 vUv;
      void main(){ vec4 r=textureLod(tRing,vUv,0.)*.28; r+=(textureLod(tRing,vUv+uTexel*vec2(.9,.35),0.)+textureLod(tRing,vUv+uTexel*vec2(-.35,.9),0.)+textureLod(tRing,vUv+uTexel*vec2(-.9,-.35),0.)+textureLod(tRing,vUv+uTexel*vec2(.35,-.9),0.))*.18;
        gl_FragColor=vec4(textureLod(tScene,vUv,0.).rgb*(1.-r.a)+r.rgb,1.); gl_FragDepth=textureLod(tDepth,vUv,0.).r; }`,
  })
  const mesh = new THREE.Mesh(quad, material), scene = new THREE.Scene()
  mesh.frustumCulled = false; scene.add(mesh)
  const resize = (width: number, height: number) => { const s = haze.resolution; target.setSize(Math.ceil(width * s), Math.ceil(height * s)); mixed.setSize(width, height); compose.uniforms.uTexel.value.set(1 / target.width, 1 / target.height) }
  /** Marches the ring over the finished solid scene and returns the target that holds both. */
  const render = (renderer: THREE.WebGLRenderer, stage: THREE.WebGLRenderTarget, view: THREE.PerspectiveCamera) => {
    uDepth.value = stage.depthTexture; uRange.value.set(view.near, view.far)
    uniforms.uEye.value.setFromMatrixPosition(view.matrixWorld); uniforms.uInv.value.copy(view.projectionMatrixInverse); uniforms.uWorld.value.copy(view.matrixWorld); uniforms.uPx.value = 2 / (view.projectionMatrix.elements[5] * target.height)
    mesh.material = material; renderer.setRenderTarget(target); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, camera)
    mesh.material = compose; compose.uniforms.tScene.value = stage.texture; renderer.setRenderTarget(mixed); renderer.clear(); renderer.render(scene, camera)
    return mixed
  }
  return { scene, camera, render, resize, target: mixed, dispose: () => { noise.dispose(); target.dispose(); mixed.dispose(); quad.dispose(); material.dispose(); compose.dispose() } }
}
