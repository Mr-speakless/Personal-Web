import * as THREE from 'three'
import { world } from '../../../config/stjornur'

/** Uniforms for everything in `world.ring` that can change while the world runs. They are part of `Shared`, so every material can read them. */
export function createRingLook() {
  const number = () => ({ value: 0 }), color = () => ({ value: new THREE.Color() })
  const uniforms = {
    uColIn: color(), uColMid: color(), uColOut: color(), uGlowCol: color(), uColAt: { value: new THREE.Vector2() },
    uBright: number(), uFill: number(), uContrast: number(), uOpacity: number(), uClump: number(), uGrain: number(), uRelief: number(), uStretch: number(), uWaves: number(), uDefocus: number(),
    uGlow: number(), uReach: number(), uSpots: number(), uRockLight: number(), uRockAmount: number(), uThick: number(),
    uHazeT: number(), uHazeMid: number(), uHazeFront: number(), uHazeBright: number(), uHazePuff: number(), uHazeGlow: number(),
  }
  const apply = () => {
    const { look, haze, thickness } = world.ring, u = uniforms
    u.uColIn.value.set(look.colorInner); u.uColMid.value.set(look.colorMiddle); u.uColOut.value.set(look.colorOuter); u.uGlowCol.value.set(look.glowColor); u.uColAt.value.set(Math.max(look.middleAt, 0.01), look.outerAt)
    u.uBright.value = look.brightness; u.uFill.value = look.fill; u.uContrast.value = look.contrast; u.uOpacity.value = look.opacity
    u.uClump.value = look.clumps; u.uGrain.value = look.grain; u.uRelief.value = look.relief; u.uStretch.value = Math.max(look.stretch, 0.2); u.uWaves.value = look.waves; u.uDefocus.value = look.blur
    u.uGlow.value = look.glow; u.uReach.value = Math.max(look.glowReach, 0.01); u.uSpots.value = look.spots; u.uRockLight.value = look.rockLight; u.uRockAmount.value = look.rockAmount; u.uThick.value = thickness
    u.uHazeT.value = haze.thickness; u.uHazeMid.value = haze.middle; u.uHazeFront.value = haze.front; u.uHazeBright.value = haze.brightness; u.uHazePuff.value = haze.puff; u.uHazeGlow.value = haze.glow
  }
  apply()
  return { uniforms, apply }
}
export type RingLookUniforms = ReturnType<typeof createRingLook>['uniforms']

/** GLSL side: `ringTint` is the colour across the ring; `around` keeps a noise pattern seamless when it is stretched. */
export const RING_LOOK = /* glsl */`
uniform vec3 uColIn,uColMid,uColOut,uGlowCol; uniform vec2 uColAt; uniform float uBright,uFill,uContrast,uOpacity,uClump,uGrain,uRelief,uStretch,uWaves,uDefocus,uGlow,uReach,uSpots,uHazeT,uHazeMid,uHazeFront,uHazeBright,uHazePuff,uHazeGlow;
vec3 ringTint(float x){ return mix(mix(uColIn,uColMid,smoothstep(0.,uColAt.x,x)),uColOut,smoothstep(uColAt.y,uColAt.y+.12,x)); }
float around(float n){ return max(floor(n/uStretch+.5),1.); }
`
