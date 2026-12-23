import * as THREE from 'three'
import { NOISE } from './glsl'
import type { Shared } from './planet'

/** Height of the painting in scene units; its width follows the author's 4.7:1 scroll. */
const HEIGHT = 5.6, WIDTH = HEIGHT * (6710 / 1426)

/** The author's mural (FrescoStart) painted on a rock wall and read by torchlight. */
export function createMural(shared: Shared, fresco: THREE.Texture, rock: THREE.Texture, lowPower: boolean) {
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x000000)
  const uTorch = { value: new THREE.Vector3(0, 0, 2) }, uFlame = { value: 1 }, uPixel = { value: 1 }
  const geometry = new THREE.PlaneGeometry(WIDTH + 14, HEIGHT + 7, lowPower ? 300 : 620, lowPower ? 90 : 190)
  const wall = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...shared, tFresco: { value: fresco }, tRock: { value: rock }, uTorch, uFlame },
    vertexShader: /* glsl */`${NOISE} varying vec3 vP; varying vec2 vQ;
      float relief(vec2 p){ float a=fbm(vec3(p*.32,3.)); float b=1.-abs(2.*fbm(vec3(p*.9,11.))-1.); float edge=smoothstep(${(HEIGHT * 0.46).toFixed(2)},${(HEIGHT * 0.9).toFixed(2)},abs(p.y)); return (a-.5)*1.5+(b-.6)*.28+edge*(1.3+b*1.2)*(p.y>0.?1.4:.9); }
      void main(){ vQ=position.xy; vP=vec3(position.xy,relief(position.xy)); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: /* glsl */`${NOISE} uniform sampler2D tFresco,tRock; uniform vec3 uTorch,uEnergy; uniform float uTime,uFlame; varying vec3 vP; varying vec2 vQ;
      float grain(vec2 p){ return dot(texture2D(tRock,p*.21).rgb,vec3(.33))*.65+dot(texture2D(tRock,p*.67+.3).rgb,vec3(.33))*.35; }
      void main(){ vec3 dx=dFdx(vP), dy=dFdy(vP); vec3 n=normalize(cross(dx,dy)); float g=grain(vQ); float e=.012; float gx=grain(vQ+vec2(e,0.))-g, gy=grain(vQ+vec2(0.,e))-g; n=normalize(n-vec3(gx,gy,0.)*.10/e*.55);
        vec3 stone=pow(texture2D(tRock,vQ*.21).rgb*.6+texture2D(tRock,vQ*.67+.3).rgb*.4,vec3(2.2)); stone=mix(vec3(dot(stone,vec3(.33))),stone,.4)*vec3(.92,.86,.80)*.62;
        vec2 uv=vQ/vec2(${WIDTH.toFixed(3)},${HEIGHT.toFixed(3)})+.5; vec3 art=vec3(0.); float paint=0.;
        if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){ art=pow(texture2D(tFresco,uv).rgb,vec3(2.2)); float hi=max(art.r,max(art.g,art.b)), lo=min(art.r,min(art.g,art.b)); paint=smoothstep(.006,.06,hi-lo); }
        // Pigment sits on the high points of the stone and has flaked out of the pores.
        float wear=smoothstep(.16,.42,g+fbm(vec3(vQ*1.7,5.))*.35-.08); float a=paint*mix(.45,1.,wear); vec3 pigment=art/max(max(art.r,max(art.g,art.b)),.02); vec3 paintColor=pigment*(art.b>art.r?vec3(.10,.42,.60):vec3(.62,.60,.62)); vec3 albedo=mix(stone,paintColor,a*.93);
        vec3 l=uTorch-vP; float d=length(l); l/=d; float fall=1./(1.+d*d*.115); float diff=max(dot(n,l),0.); vec3 V=normalize(cameraPosition-vP);
        vec3 col=albedo*vec3(1.,.55,.25)*diff*fall*(1.-exp(-d*.55))*11.2*uFlame; col+=albedo*vec3(.5,.62,.8)*.10*fall; col+=vec3(1.,.6,.3)*pow(max(dot(reflect(-l,n),V),0.),18.)*fall*.10*g*uFlame;
        // The blue pigment is ground from the fallen stones, so it still gives light.
        float blue=smoothstep(.0,.05,art.b-art.r)*a; float pulse=.72+.28*sin(uTime*.9-length(vQ-vec2(2.4,.4))*2.2), travel=pow(.5+.5*sin(vQ.x*1.7+vQ.y*.8-uTime*.7+fbm3(vec3(vQ*.9,uTime*.08))*5.),4.); col*=1.-blue*.55; col+=(vec3(.03,.62,1.05)*pulse*1.05+vec3(.30,1.35,1.7)*travel*.55)*blue*(.35+.65*wear);
        float open=smoothstep(-${(WIDTH / 2 + 1).toFixed(1)},-${(WIDTH / 2 + 6.5).toFixed(1)},vP.x); col+=albedo*vec3(.10,.30,.42)*open*2.; gl_FragColor=vec4(col,1.); }`,
  }))
  wall.frustumCulled = false
  scene.add(wall)

  // Embers rising through the torchlight.
  const count = lowPower ? 90 : 260, seeds = new Float32Array(count * 3)
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(seeds, 3))
  const embers = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: shared.uTime, uTorch, uPixel },
    vertexShader: 'uniform float uTime,uPixel; uniform vec3 uTorch; varying float vA; void main(){ float k=fract(uTime*(.05+position.x*.08)+position.y); vec3 p=vec3(uTorch.x+(position.z-.5)*11.+sin(uTime*.7+position.x*40.)*.3,-4.+k*8.,1.2+position.x*3.6); vec4 mv=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*mv; gl_PointSize=(.6+position.y*2.)*9./-mv.z*uPixel*1.6; vA=smoothstep(0.,.1,k)*(1.-k)*(.5+.5*sin(uTime*5.+position.y*60.)); }',
    fragmentShader: 'varying float vA; void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(1.6,.62,.18)*vA*smoothstep(.5,.0,d),1.); }',
  }))
  embers.frustumCulled = false
  scene.add(embers)

  const target = new THREE.Vector3()
  /** `along` is a position in the painting, 0 = left edge, 1 = right edge. */
  const update = (camera: THREE.PerspectiveCamera, along: number, time: number, sway: { x: number; y: number }, phone: boolean) => {
    const reach = phone ? 9.2 : 7.6, x = (along - 0.5) * WIDTH
    camera.fov = 48; camera.up.set(0, 1, 0)
    camera.position.set(x + sway.x * 0.5 - 0.5, 0.15 + sway.y * 0.25, reach)
    camera.lookAt(target.set(x + 0.35, 0.05, 0))
    uTorch.value.set(x + 0.7 + Math.sin(time * 0.6) * 0.25 + sway.x * 2.2, 0.5 + Math.sin(time * 0.83) * 0.18 + sway.y * 1.1, 2.9)
    uFlame.value = 0.9 + 0.07 * Math.sin(time * 11) * Math.sin(time * 7.3) + 0.05 * Math.sin(time * 3.1)
  }
  return { scene, update, uPixel }
}
