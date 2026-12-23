import * as THREE from 'three'
import { world } from '../../../config/stjornur'
import { NOISE, RING } from './glsl'

import type { RingLookUniforms } from './ringLook'

export const IMPACT_SLOTS = 6
export type Shared = RingLookUniforms & {
  uTime: { value: number }
  uSun: { value: THREE.Vector3 }
  uRing: { value: THREE.Texture }
  uRingR: { value: THREE.Vector2 }
  /** xyz = direction of the strike on the unit sphere, w = start time. */
  uImpacts: { value: THREE.Vector4[] }
  /** xyz = point on the ring, w = start time. */
  uRingHits: { value: THREE.Vector4[] }
  uEnergy: { value: THREE.Color }
  /** 0–1: how much of the ring exists. */
  uGrow: { value: number }
}

type Maps = { color: THREE.Texture; normal: THREE.Texture; data: THREE.Texture; clouds: THREE.Texture; surface: THREE.Texture }

export function createPlanet(shared: Shared, maps: Maps) {
  const R = world.planet.radius
  const group = new THREE.Group()
  const uCloud = { value: 0 }
  /** 0–1: spread of the habitable belt. */
  const uLife = { value: 0 }
  /** 0–1: fires of the first settlements on the night side. */
  const uCity = { value: 0 }

  const vertex = /* glsl */`
    varying vec3 vN; varying vec3 vP; varying vec2 vUv2;
    void main(){ vN=normalize(position); vUv2=uv; vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`

  const surface = new THREE.ShaderMaterial({
    uniforms: { ...shared, tColor: { value: maps.color }, tNormal: { value: maps.normal }, tData: { value: maps.data }, tClouds: { value: maps.clouds }, tSurface: { value: maps.surface }, uCloud, uLife, uCity },
    vertexShader: vertex,
    fragmentShader: /* glsl */`
      ${NOISE} ${RING}
      uniform sampler2D tColor,tNormal,tData,tClouds,tSurface; uniform float uTime,uCloud,uLife,uCity; uniform vec4 uImpacts[${IMPACT_SLOTS}]; uniform vec3 uEnergy;
      varying vec3 vN; varying vec3 vP; varying vec2 vUv2;
      vec3 tri(vec3 p,vec3 n){ vec3 w=pow(abs(n),vec3(5.)); w/=w.x+w.y+w.z; return texture2D(tSurface,p.zy).rgb*w.x+texture2D(tSurface,p.xz).rgb*w.y+texture2D(tSurface,p.xy).rgb*w.z; }
      void main(){
        vec3 N=normalize(vN), V=normalize(cameraPosition-vP), L=uSun;
        vec3 T=normalize(vec3(N.z,0.,-N.x)+vec3(1e-5)), B=cross(N,T);
        vec3 data=texture2D(tData,vUv2).rgb;
        float dist=length(cameraPosition-vP), near=1.-smoothstep(5.,30.,dist);
        vec3 nm=texture2D(tNormal,vUv2).xyz*2.-1.;
        vec3 dA=tri(N*4.3,N), dB=tri(N*13.7,N); float det=dot(dA*.6+dB*.4,vec3(.33));
        vec2 dg=vec2(dFdx(det),dFdy(det));
        vec3 dpx=dFdx(vP), dpy=dFdy(vP); vec3 r1=cross(dpy,N), r2=cross(N,dpx); float dd=dot(dpx,r1);
        vec3 bump=(r1*dg.x+r2*dg.y)*sign(dd)/max(abs(dd),1e-6);

        // The habitable belt spreads from the equator along the texture's own ragged field, so it
        // has no edge: dust settles first, then blue-green lowland, then water.
        float lm=0., high=1., water=0., coast=0.; if(uLife>.001&&abs(N.y)<.66){ float edge=(fbm3(N*4.6+2.)-.5)*.34+(fbm3(N*13.)-.5)*.10; lm=(1.-smoothstep(.040,.150,abs(N.y)+edge*.42+(1.-uLife)*.4))*smoothstep(.02,.30,uLife);
        // Under the ring nothing falls any more, so the ground is remade: craters and storm scars give way to
        // eroded land with basins, coasts and river plains.
        if(lm>.001){ vec3 lw=vec3(vnoise(N*4.+4.),vnoise(N*4.+19.),vnoise(N*4.+31.))-.5; high=fbm(N*3.4+lw*1.1+7.)+(det-.5)*.07; water=lm*(1.-smoothstep(.350,.366,high)); coast=lm*exp(-pow((high-.368)/.014,2.)); } }
        vec2 hg=vec2(dFdx(high),dFdy(high));
        vec3 slope=(r1*hg.x+r2*hg.y)*sign(dd)/max(abs(dd),1e-6); float rough=1.-lm*.88; vec3 n=normalize(T*nm.x*1.05*rough+B*nm.y*1.05*rough+N*nm.z-bump*.03*near*(1.-water)*rough-slope*.55*lm*(1.-water));
        vec3 albedo=pow(texture2D(tColor,vUv2).rgb,vec3(2.2)); albedo*=mix(1.,.5+det*1.25,.3+.5*near);
        // Matte, dusty slate as in Prologue Rendering 1: whites held down, royal blue turned grey.
        float lum=dot(albedo,vec3(.3,.5,.2)); albedo=mix(vec3(lum)*vec3(.86,1.,1.10),albedo,.42); albedo*=.30/(.30+lum*1.15)*1.12; albedo=mix(albedo,vec3(.105,.098,.100),smoothstep(.52,.80,fbm3(N*3.1+8.))*.42);
        float wet=fbm3(N*7.+40.); vec3 land=mix(vec3(.022,.100,.082),vec3(.115,.165,.125),smoothstep(.36,.66,wet)); land=mix(land,vec3(.215,.225,.220),smoothstep(.60,.74,high)); land=mix(land,vec3(.20,.26,.235),coast*.6); land*=.72+det*.56;
        vec3 sea=mix(vec3(.004,.024,.052),vec3(.016,.150,.190),smoothstep(.285,.363,high));
        albedo=mix(albedo,mix(albedo,land,.95),lm); albedo=mix(albedo,sea,water);

        float geo=dot(N,L), ndl=max(dot(n,L),0.)*smoothstep(-.10,.22,geo);
        float cs=texture2D(tClouds,vec2(vUv2.x+uCloud,vUv2.y)+vec2(.0022,.0012)).r*(1.-lm*.8); float shadow=ringShadow(vP)*(1.-.5*smoothstep(.12,.75,cs));
        vec3 col=albedo*vec3(.93,.98,1.04)*2.5*ndl*shadow;
        // Sky fill keeps the night side a readable blue instead of black.
        col+=albedo*(vec3(.040,.092,.135)+vec3(.030,.070,.085)*max(dot(n,V),0.));
        vec3 H=normalize(L+V); col+=water*vec3(.45,.85,1.)*pow(max(dot(normalize(mix(N,n,.3)),H),0.),60.)*1.5*smoothstep(0.,.2,geo)*shadow;

        // Energy under the crust: faint, slow, and only in hairlines.
        float patchy=smoothstep(.45,.78,fbm3(N*2.4+uTime*.006)); float vein=data.r*(.4+.6*sin(uTime*.5+N.x*9.+N.y*13.)); col+=vec3(.10,.55,.75)*vein*patchy*(1.-lm)*.30;

        // Impacts seen through the air: a soft scorch, a glow that sinks into it, and the light of the
        // burst spread by haze. No sharp lines: there is always atmosphere in between.
        for(int i=0;i<${IMPACT_SLOTS};i++){ float a=uTime-uImpacts[i].w; if(a<0.||a>24.) continue;
          float d=acos(clamp(dot(N,uImpacts[i].xyz),-1.,1.)); if(d>.6) continue; float n1=fbm3(N*13.+uImpacts[i].w), n2=fbm3(N*31.+3.); float grow=1.-exp(-a*1.6), keep=smoothstep(24.,9.,a);
          float rag=d*(1.+(n1-.5)*1.3+(n2-.5)*.5); // Both edges scale with the growth: with a fixed inner edge the ramp was inverted in the first frames and darkened the whole area.
          float on=smoothstep(.05,.6,a); float scorch=(1.-smoothstep(.012*grow,.115*grow+.0005,rag))*on; col*=1.-scorch*.72*keep; float dustv=(1.-smoothstep(.05*grow,.24*grow+.0005,rag))*.35*keep*on; col=mix(col,vec3(.115,.108,.105)*(.12+ndl)*shadow,dustv*(1.-scorch));
          float hot=exp(-pow(rag/.030,2.)); col+=mix(vec3(5.,1.7,.42),uEnergy*vec3(.5,.9,1.),smoothstep(1.2,5.,a))*hot*(.35+n2)*mix(exp(-a*.45),.10,smoothstep(3.,9.,a))*keep*1.3; }

        // First fires of civilisation on the dark half of the belt.
        // They come on one settlement at a time, only after people have appeared (uCity), along coasts and plains.
        // A few tribes, far apart: most of the belt stays dark. Each place is a handful of campfires.
        if(uCity>.001&&lm>.3){ float lights=0.; vec3 site=N*7.5, home=floor(site); float who=h31(home+21.); if(who>.66){ vec3 at=fract(site)-.5-(vec3(h31(home+1.),h31(home+2.),h31(home+4.))-.5)*.5; float place=exp(-dot(at,at)*15.);
            vec3 g=N*120., id=floor(g); float r=h31(id); vec3 c=fract(g)-.5-(vec3(h31(id+3.),h31(id+5.),h31(id+9.))-.5)*.5; float order=(who-.66)*2.1+r*.25; lights=step(1.-place*.42,r)*exp(-dot(c,c)*22.)*smoothstep(order,order+.12,uCity)*(.8+.2*sin(uTime*3.+r*90.)); }
          col+=vec3(1.,.52,.20)*lights*smoothstep(.3,.8,lm)*(1.-water)*(1.-smoothstep(-.10,.34,geo))*7.; }

        // Air: thin and uneven, thicker where the energy pools.
        float leak=.45+1.1*smoothstep(.3,.75,fbm3(N*2.1+vec3(0.,uTime*.012,3.))); float fr=pow(clamp(1.-dot(N,V),0.,1.),4.2); float day=smoothstep(-.45,.5,geo);
        col=mix(col,vec3(.07,.42,.72)*(.30+1.35*day)*leak,fr*(.30+.55*day)); col+=vec3(.20,.72,1.)*pow(fr,3.)*leak*(.35+1.3*day)*.8;
        gl_FragColor=vec4(col,1.);
      }`,
  })
  const ball = new THREE.Mesh(new THREE.SphereGeometry(R, 192, 128), surface)

  const cloudMaterial = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { ...shared, tClouds: { value: maps.clouds }, uCloud, uLife },
    vertexShader: vertex,
    fragmentShader: /* glsl */`
      ${NOISE} ${RING}
      uniform sampler2D tClouds; uniform float uCloud,uTime,uLife; uniform vec4 uImpacts[${IMPACT_SLOTS}]; varying vec3 vN; varying vec3 vP; varying vec2 vUv2;
      void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vP);
        vec2 q=vec2(vUv2.x+uCloud,vUv2.y); vec2 w=(vec2(vnoise(N*7.),vnoise(N*7.+9.))-.5)*.012;
        // A burst below pushes the deck outwards: the pattern itself moves away from the centre, piles up
        // in a soft wall, and slowly flows back.
        vec3 T=normalize(vec3(N.z,0.,-N.x)+vec3(1e-5)), B=cross(N,T); float cosy=max(length(N.xz),.2), clearA=1., wall=0.; vec3 glow=vec3(0.); vec2 push=vec2(0.);
        for(int i=0;i<${IMPACT_SLOTS};i++){ float t=uTime-uImpacts[i].w; if(t<0.||t>16.) continue; vec3 c0=uImpacts[i].xyz; float d=acos(clamp(dot(N,c0),-1.,1.)); if(d>.85) continue; float n1=fbm3(N*9.+uImpacts[i].w), back=smoothstep(16.,6.,t);
          float R=.17*(1.-exp(-t*.95))*(.75+.5*n1), dn=d; vec3 dir=N-c0*dot(N,c0); dir/=max(length(dir),1e-4); push-=vec2(dot(dir,T)/(6.2832*cosy),dot(dir,B)/3.1416)*min(R,d)*exp(-pow(dn/(R*1.7+.01),2.))*back;
          clearA*=1.-(1.-smoothstep(R*.55,R*1.02+.0005,dn))*smoothstep(.0,.25,t)*back*.96; float wide=.018+R*.28; wall+=exp(-pow((dn-R*1.12)/wide,2.))*(.35+1.1*n1)*back*exp(-t*.12);
          float front=t*.115; wall+=exp(-pow((dn-front)/(.010+t*.012),2.))*exp(-t*1.1)*.55*(.5+n1);
          // Light from the burst, diffused by the thickness of the air.
          glow+=vec3(3.4,1.75,.80)*(exp(-dn*dn*150.)*2.2+exp(-dn*dn*26.)*.62+exp(-dn*5.5)*.12)*exp(-t*1.7)+vec3(1.4,.42,.10)*exp(-pow((dn-R*.8)/(R*.5+.01),2.))*exp(-t*.55)*.35; }
        q+=push;
        float c=texture2D(tClouds,q+w,1.2).r, l=texture2D(tClouds,q+w-vec2(.0014,.0010),1.2).r;
        // Calm weather under the ring: no storms, but long trade-wind bands and small fair-weather clouds.
        float calm=0.; if(uLife>.001&&abs(N.y)<.60) calm=(1.-smoothstep(.07,.20,abs(N.y)+(fbm3(N*4.6+2.)-.5)*.14+(1.-uLife)*.4))*smoothstep(.02,.30,uLife);
        if(calm>.001){ vec3 cp=vec3(N.x*cos(uCloud*6.28)-N.z*sin(uCloud*6.28),N.y,N.x*sin(uCloud*6.28)+N.z*cos(uCloud*6.28)); vec3 bw=vec3(0.,(fbm3(cp*4.)-.5)*.10,0.); float bands=fbm3((cp+bw)*vec3(5.,30.,5.)), puffs=fbm(cp*vec3(26.,38.,26.)+bands*2.), field=smoothstep(.42,.66,fbm3(cp*vec3(4.,9.,4.)+9.)); float cc=smoothstep(.50,.74,puffs*.72+bands*.36)*field; vec3 cq=cp+vec3(-.004,.002,.003); float cl=smoothstep(.50,.74,fbm3(cq*vec3(26.,38.,26.)+bands*2.)*.72+bands*.36)*field; c=mix(c,cc,calm); l=mix(l,cl,calm); }
        float veil=mix(.14,.22,smoothstep(8.,30.,length(cameraPosition-vP))); float a=smoothstep(.10,1.,c)*veil*(1.+calm*1.9)*smoothstep(1.,.86,abs(N.y));
        float geo=dot(N,uSun), lit=smoothstep(-.12,.5,geo)*ringShadow(vP); float relief=clamp(1.+(c-l)*1.5,.6,1.35);
        a=a*clearA+min(wall,1.2)*.42; vec3 col=mix(vec3(.42,.56,.70),vec3(.55,.60,.64),min(wall,1.)*.6); col=mix(col,vec3(.72,.80,.86),calm*.8); col*=lit*.95*relief+.05; col=mix(col,vec3(.16,.62,.78)*(.1+1.4*lit),pow(1.-max(dot(N,V),0.),3.)*.7);
        gl_FragColor=vec4(col*a+glow*(.30+1.4*a),a); }`,
  })
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0065, 128, 96), cloudMaterial)
  clouds.renderOrder = 1

  const air = new THREE.Mesh(new THREE.SphereGeometry(R * 1.21, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    uniforms: { ...shared },
    vertexShader: vertex,
    fragmentShader: /* glsl */`
      ${NOISE} uniform vec3 uSun; uniform float uTime; varying vec3 vP;
      void main(){ vec3 d=normalize(vP-cameraPosition); float b=dot(-cameraPosition,d); vec3 c=cameraPosition+d*b; float h=max(length(c)/${R.toFixed(1)}-1.,0.);
        vec3 n=normalize(c); float day=smoothstep(-.6,.6,dot(n,uSun));
        // Patches where the field lets go, and fine spikes that lean and stretch with height.
        float leak=smoothstep(.28,.74,fbm3(n*2.1+vec3(0.,uTime*.012,3.))); vec3 w=vec3(fbm3(n*5.+uTime*.03),fbm3(n*5.+7.),fbm3(n*5.+13.-uTime*.02))-.5;
        float hair=pow(1.-abs(2.*fbm(n*17.+w*(2.+h*46.)+vec3(uTime*.05))-1.),5.); float veil=fbm3(n*7.+w*3.+vec3(0.,-uTime*.05,h*9.));
        float line=exp(-h*mix(300.,130.,leak))*(.35+2.3*leak*leak); float skin=exp(-h*mix(85.,34.,leak))*(.10+.55*leak*veil); float spikes=exp(-h*mix(60.,15.,leak))*hair*(.08+1.5*leak*leak); float haze=exp(-h*13.)*.085*(.4+leak);
        float shell=(line+skin+spikes+haze)*smoothstep(.2,.10,h);
        vec3 col=mix(vec3(.03,.30,.70),vec3(.46,.93,1.),clamp(line*.9+spikes*.5,0.,1.)); float fwd=pow(max(dot(d,uSun),0.),5.);
        gl_FragColor=vec4(col*shell*(.34+.95*day+fwd*1.4),1.); }`,
  }))
  air.renderOrder = 2
  group.add(ball, clouds, air)
  return { group, uCloud, uLife, uCity }
}

/** Nebula baked once into a cube map, plus point stars that stay sharp. */
export function createSky(renderer: THREE.WebGLRenderer, starCount: number) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */`
      ${NOISE} varying vec3 vD;
      void main(){ vec3 d=normalize(vD); vec3 w=vec3(fbm(d*2.1),fbm(d*2.1+7.),fbm(d*2.1+13.))-.5;
        // A luminous blue streak crosses the sky, as on the original world-setting board.
        vec3 axis=normalize(vec3(.93,.25,.18)); float band=dot(d,axis)+w.x*.42; float streak=exp(-pow(band/.24,2.));
        float cloud=fbm(d*3.1+w*2.2), wisps=pow(1.-abs(2.*fbm(d*4.4+w*3.)-1.),3.), dark=smoothstep(.42,.72,fbm(d*5.+w*3.4+31.));
        vec3 col=vec3(.0016,.0040,.0078); col+=vec3(.006,.026,.046)*smoothstep(.32,.8,cloud);
        col+=vec3(.022,.080,.125)*streak*(cloud*1.5)*(1.-dark*.78); col+=vec3(.045,.13,.17)*streak*wisps*.55*(1.-dark*.6);
        col+=vec3(.004,.045,.05)*smoothstep(.5,.85,fbm(d*2.3+51.+w*1.5));
        col+=vec3(.5,.7,.9)*smoothstep(.9965,1.,h31(floor(d*420.)))*(.04+streak*.16);
        gl_FragColor=vec4(col,1.); }`,
  })
  const target = new THREE.WebGLCubeRenderTarget(1024, { type: THREE.HalfFloatType, generateMipmaps: false })
  const bakeScene = new THREE.Scene()
  const box = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 32), material)
  bakeScene.add(box)
  new THREE.CubeCamera(0.1, 10, target).update(renderer, bakeScene)
  box.geometry.dispose(); material.dispose()

  const position = new Float32Array(starCount * 3), info = new Float32Array(starCount * 2)
  const v = new THREE.Vector3()
  for (let i = 0; i < starCount; i++) {
    v.randomDirection().multiplyScalar(400).toArray(position, i * 3)
    info[i * 2] = Math.pow(Math.random(), 7)
    info[i * 2 + 1] = Math.random()
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('info', new THREE.BufferAttribute(info, 2))
  const uPixel = { value: 1 }
  const stars = new THREE.Points(geometry, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uPixel },
    vertexShader: 'attribute vec2 info; uniform float uPixel; varying vec3 vC; void main(){ gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.); gl_PointSize=(1.1+info.x*3.4)*uPixel; vC=mix(vec3(.62,.82,1.),vec3(1.,.86,.72),step(.82,info.y))*(.12+info.x*2.6); }',
    fragmentShader: 'varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vC*smoothstep(.5,.0,d),1.); }',
  }))
  stars.frustumCulled = false
  stars.renderOrder = -1
  return { texture: target.texture, stars, uPixel, dispose: () => target.dispose() }
}
