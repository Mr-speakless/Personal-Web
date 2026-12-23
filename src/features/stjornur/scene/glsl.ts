/** Shared GLSL snippets. */
export const NOISE = /* glsl */`
float h31(vec3 p){ p=fract(p*.1031); p+=dot(p,p.zyx+31.32); return fract((p.x+p.y)*p.z); }
float h21(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float vnoise(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
float fbm(vec3 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vnoise(p); p=p*2.03+17.1; a*=.5; } return s; }
/* Three octaves, for broad shapes that need no fine grain. */
float fbm3(vec3 p){ return (vnoise(p)*.5+vnoise(p*2.03+17.1)*.25+vnoise(p*4.12+51.8)*.125)*1.107; }
`

/**
 * Ring lookup (r → colour + density) and the shadows planet and ring cast on each other. The
 * ring's shadow uses a blurred mip: a crisp one drew concentric lines across the southern half.
 */
export const RING = /* glsl */`
uniform sampler2D uRing; uniform vec2 uRingR; uniform vec3 uSun; uniform float uGrow;
// Sampled before the range test: inside a branch the mip level is undefined and the rim breaks into dashes.
vec4 ringAt(float r){ float x=(r-uRingR.x)/(uRingR.y-uRingR.x); vec4 k=texture2D(uRing,vec2(clamp(x,0.,1.),.5)); return k*step(0.,x)*step(x,1.); }
float ringShadow(vec3 p){ float t=-p.y/uSun.y; if(t<=0.) return 1.; vec2 q=p.xz+uSun.xz*t; float x=(length(q)-uRingR.x)/(uRingR.y-uRingR.x);
  float a=textureLod(uRing,vec2(clamp(x,.02,.98),.5),7.).a*smoothstep(-.12,.16,x)*smoothstep(1.12,.84,x); return 1.-a*.5*uGrow; }
float planetShadow(vec3 p){ float b=dot(p,uSun); if(b>0.) return 1.; float d=length(p-uSun*b); return smoothstep(9.6,10.5,d); }
`
