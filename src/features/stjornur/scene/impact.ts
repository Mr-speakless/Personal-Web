import * as THREE from 'three'
import { NOISE } from './glsl'
import { IMPACT_SLOTS, type Shared } from './planet'

const REACH = 1.55

/**
 * What a strike does to the air above it: a volume of dust and steam that climbs out of the opened
 * cloud deck, lit from below while the ground is hot and by the sun afterwards. One ray-marched
 * sphere per impact slot, so it has depth from every side and is hidden by the horizon.
 */
export function createPlumes(shared: Shared, lowPower: boolean) {
  const group = new THREE.Group(), geometry = new THREE.SphereGeometry(REACH, 24, 16)
  const plumes = Array.from({ length: IMPACT_SLOTS }, (_, i) => {
    const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...shared, uSlot: { value: new THREE.Vector4(0, 1, 0, -999) } },
      vertexShader: 'varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: /* glsl */`${NOISE} uniform vec4 uSlot; uniform vec3 uSun,uEnergy; uniform float uTime; varying vec3 vP;
        float cloud(vec3 p,float a){ vec3 n=uSlot.xyz; float r=length(p), h=r-10.; float al=dot(p,n); float d=length(p-n*al); float g=1.-exp(-a*.75), H=.12+1.0*g; if(h<-.01||h>H+.5) return 0.;
          // Ejecta leave in an opening curtain, not as a mushroom: hollow at the top, ragged along the rim.
          float open=.05+.34*h+.010*a, edge=(d-open*.72)/(.05+.10*h); float stem=(exp(-pow(d/(.05+.10*h),2.))*exp(-h*2.2)+exp(-edge*edge)*.62)*smoothstep(H*1.05,H*.45,h);
          float ring=d-(.05+.20*g), up=h-H*.88, w=.07+.15*g; float cap=exp(-(ring*ring+up*up*1.5)/(w*w));
          float s=d-1.05*(1.-exp(-a*.55)), sw=.05+.10*g; float surge=exp(-s*s/(sw*sw))*exp(-h/(.03+.05*g))*.5;
          float body=max(stem*.85,cap*.34)+surge; if(body<.02) return 0.; vec3 q=p*5.2-n*a*.55; float f=fbm3(q+vnoise(q*2.1)*.7)*.75+vnoise(q*4.7)*.25; return body*smoothstep(.26,.62,f*.75+body*.32); }
        void main(){ float a=uTime-uSlot.w; vec3 d=normalize(vP-cameraPosition), c=uSlot.xyz*10.65; vec3 o=vP-c; float b=dot(o,d); float len=-2.*b; if(len<=0.) discard;
          // The ray ends on the ground.
          float pb=dot(vP,d), pc=dot(vP,vP)-99.9, disc=pb*pb-pc; if(disc>0.){ float hit=-pb-sqrt(disc); if(hit>0.) len=min(len,hit); }
          const int N=${lowPower ? 14 : 30}; float st=len/float(N), T=1.; vec3 col=vec3(0.); float j=h21(gl_FragCoord.xy+fract(uTime)*61.); float heat=exp(-a*.85), day=smoothstep(-.15,.35,dot(uSlot.xyz,uSun));
          for(int i=0;i<N;i++){ vec3 p=vP+d*st*(float(i)+j); float k=cloud(p,a); if(k<.004) continue; float shade=exp(-cloud(p+uSun*.10,a)*2.6)*.8+.2; float h=length(p)-10., dd=length(p-uSlot.xyz*dot(p,uSlot.xyz));
            vec3 light=vec3(1.45,1.36,1.26)*shade*day+vec3(.05,.11,.16); light+=(vec3(7.,2.6,.65)*exp(-h*2.6)+uEnergy*1.2*exp(-h*5.)*(1.-heat))*exp(-dd*dd*22.)*heat*1.6; float al=1.-exp(-k*st*13.); col+=T*al*light*vec3(.31,.33,.36); T*=1.-al; if(T<.02) break; }
          float fade=smoothstep(0.,.25,a)*smoothstep(12.,3.5,a); gl_FragColor=vec4(col*fade,(1.-T)*fade); }`,
    }))
    mesh.renderOrder = 3; mesh.visible = false; group.add(mesh)
    return { mesh, slot: i }
  })
  const update = (time: number) => {
    for (const { mesh, slot } of plumes) {
      const hit = shared.uImpacts.value[slot], age = time - hit.w
      mesh.visible = age > 0 && age < 12
      if (!mesh.visible) continue
      ;(mesh.material as THREE.ShaderMaterial).uniforms.uSlot.value.copy(hit)
      mesh.position.set(hit.x, hit.y, hit.z).multiplyScalar(10.65)
    }
  }
  return { group, update }
}
