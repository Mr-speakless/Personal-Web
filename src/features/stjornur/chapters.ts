/**
 * Text and camera of every chapter in the Stjörnur world. The chapters are stages of one process:
 * nothing is on screen before the step that creates it. Copy follows the author's setting boards.
 *
 * Text layout is a 12-column grid. Text only ever starts on column 2 (`left`) or column 8 (`right`)
 * and is four columns wide, next to the subject. `split` uses both sides at once, for events that
 * happen from left to right: notes with `column: 'right'` stand on the far side.
 *
 * A note only gets a line when there is one clear thing to point at. The line runs straight there.
 */
type Vec3 = [number, number, number]
/** A world position, a point on the featured creature, or a named place in the ground scene. */
export type Anchor = Vec3 | 'core' | 'bend' | 'prey' | 'mouth' | 'exit'
export type Note = {
  id: string
  /** `*words*` are set in the energy colour. */
  text: string
  /** What the line points at; without it the note is plain text. */
  at?: Anchor
  /** Side of the note in a `split` chapter. */
  column?: 'right'
  /** Moment inside the chapter (-0.5 entering … 0.5 leaving) at which the note appears. */
  from: number
  /** Chapter opened when the note is clicked. */
  to?: string
}
export type Chapter = {
  id: string
  /** Short name used in the chapter index. */
  name: string
  title: string
  text: string
  side: 'left' | 'right'
  /** `split`: text on both sides of the subject. `end`: the whole text sits on the bottom line. */
  layout?: 'split' | 'end'
  notes: Note[]
  /** What the meteors that fall on their own aim at; `both` = the ring near the equator, the ground near the poles. */
  meteors?: 'planet' | 'both'
  /** Direction of the main impact site on the unit sphere. */
  site?: Vec3
  camera: { position: Vec3; target: Vec3; up?: Vec3; fov: number; /** Moves the picture right / down, in fractions of the screen. */ shift: [number, number]; phoneShift?: [number, number]; phoneReach?: number }
}

export const chapters: Chapter[] = [
  {
    id: 'planet', name: 'The planet', title: 'It begins with a planet struck again and again',
    text: 'The planet lies in a part of space where *meteorites never stop falling*.',
    side: 'left', meteors: 'planet',
    notes: [{ id: 'n0', text: 'Under the clouds, the rock is full of *blue energy*. It rises from the planet in threads.', from: 0.16 }],
    camera: { position: [-9, 11, 47], target: [0, 0, 0], up: [0.2, 1, 0], fov: 34, shift: [0.12, 0.01], phoneReach: 1.75 },
  },
  {
    id: 'impact', name: 'Impact', title: 'Every strike opens the sky',
    text: 'A meteorite burns through the thick air and bursts above the ground. The shock *pushes the clouds apart*.',
    side: 'right', meteors: 'planet', site: [0.08, 0.5, 0.86],
    notes: [],
    camera: { position: [-9, 12, 25], target: [-0.4, 4.4, 6.6], up: [-0.10, 1, 0], fov: 38, shift: [-0.08, 0.05], phoneReach: 1.3 },
  },
  {
    id: 'escape', name: 'Escape', title: 'Some of it never comes back',
    text: 'The blast throws rock out through the atmosphere. Most of it falls back to the surface. Some escapes into space, and part of that rock carries *blue energy*.',
    side: 'left', site: [0.08, 0.5, 0.86], notes: [],
    // Low over the horizon, beside the crater. The target lies above it, where the rocks leave the air.
    camera: { position: [-1.95, 6.50, 8.80], target: [0.78, 5.86, 9.40], up: [0.02, 0.62, 0.78], fov: 46, shift: [0.13, 0.04], phoneReach: 1.25 },
  },
  {
    id: 'orbit', name: 'Debris', title: 'The escaped rock stays close',
    text: 'Strike after strike, *broken pieces of the planet gather around it*. Some of them still carry its blue energy.',
    side: 'left', meteors: 'planet',
    notes: [{ id: 'n2', text: 'For now it is only loose stone and dust. Nothing holds it together.', from: 0 }],
    camera: { position: [-6, 12, 45], target: [0, 0, 0], up: [0.14, 1, 0], fov: 38, shift: [0.12, 0.02], phoneReach: 1.9 },
  },
  {
    id: 'creature', name: 'Stjörnur', title: 'Something comes to feed',
    text: 'Stjörnur are giant ring creatures. They *live on meteorites* and the energy inside them.',
    side: 'left',
    notes: [
      { id: 'n3a', text: 'The inside of each one *spins at high speed* and presses everything it swallows against the wall.', from: -0.06 },
      { id: 'n3b', text: 'It is heavy enough to *bend the space around it a little*, and the light that passes by.', from: 0.08 },
    ],
    camera: { position: [5.51, 1.30, 19.60], target: [5.2, 1.1, 18.2], up: [0.1, 1, 0], fov: 36, shift: [0.13, 0], phoneReach: 1.55 },
  },
  {
    id: 'devour', name: 'Devouring', title: 'Rock goes in, dust comes out',
    text: 'It hunts by staying still. Its own gravity does the work.',
    side: 'left', layout: 'split',
    notes: [
      { id: 'n4a', text: 'A meteorite falls towards the opening. The near side is pulled harder than the far side, and *the whole rock is drawn out*.', at: 'prey', from: -0.16 },
      { id: 'n4b', column: 'right', text: 'It winds around the opening in one piece, until the rotation *grinds it down*. The energy stays inside.', at: 'mouth', from: -0.02 },
      { id: 'n4c', column: 'right', text: 'The rest leaves on the other side as *gravel and dust*.', at: 'exit', from: 0.1 },
    ],
    camera: { position: [4.42, 1.45, 19.60], target: [5.2, 1.06, 18.2], up: [-0.05, 1, 0], fov: 41, shift: [0.0, -0.02], phoneReach: 1.6 },
  },
  {
    id: 'ring', name: 'The ring', title: 'The dust becomes a ring',
    text: 'Meal after meal, *the dust from the rocks forms the astral ring*. It spreads along the orbit of the creatures until both ends meet.',
    side: 'left',
    notes: [{ id: 'n5', text: 'The ring is also their habitat. *Stjörnur live inside what they have eaten.*', at: 'core', from: 0.12 }],
    camera: { position: [9, 9.5, 42], target: [1, 0, 4], up: [0.22, 1, 0], fov: 42, shift: [0.11, -0.03], phoneReach: 1.6 },
  },
  {
    id: 'shield', name: 'The shield', title: 'Around the equator, it grows quiet',
    text: 'Meteorites that come in low have to cross the ring, and they *break apart inside it*. The poles have no such cover.',
    side: 'right', meteors: 'both',
    notes: [{ id: 'n6', text: 'Under the ring, the storms die down. Craters wear away, water stays, and *life has a place to begin*.', at: [4.45, 0.5, 8.97], from: 0 }],
    camera: { position: [-9, 12.5, 35.5], target: [0, 0, 1], up: [-0.14, 1, 0], fov: 38, shift: [-0.12, 0.0], phoneReach: 1.9 },
  },
  {
    id: 'humans', name: 'Humans', title: 'Humans appear',
    text: 'Long after the ring, *the first fires are lit* in the dark. One camp, then another, always under the ring and close to water.',
    side: 'left', meteors: 'both', notes: [],
    camera: { position: [17.5, 5.6, 15.5], target: [1.4, 0.2, 0.8], up: [-0.10, 1, 0], fov: 40, shift: [0.14, 0.0], phoneReach: 1.7 },
  },
  {
    id: 'protected', name: 'Protected region', title: 'Life under the ring',
    text: 'The ring protects this region and *makes civilization possible*. Here there is water, moss and quiet ground.',
    side: 'left',
    notes: [
      { id: 'n7a', text: 'From the ground, the creatures are only *slow, pale lights* in the ring.', from: -0.08 },
      { id: 'n7b', text: 'A camp at the edge of the trees. Everything its people know lies between this ground and that sky.', from: 0.06 },
    ],
    // Orbit camera used only for the dive through the clouds; the ground view is set up in createWorld.
    camera: { position: [-4.4, 1.2, 10.6], target: [-2, 0, 3], fov: 46, shift: [0, 0], phoneShift: [0, 0], phoneReach: 1 },
  },
  // The three texts follow the subtitles of the author's script, up to where the first scroll ends.
  {
    id: 'mural', name: 'The fresco', title: 'When the great stone falls',
    text: 'No one knows who painted this fresco. It foretells that *a giant energy stone will fall from the sky*. The earth will shake, and a blue sea will cover everything in sight.',
    side: 'left', layout: 'end', notes: [],
    camera: { position: [-4.4, 1.2, 10.6], target: [-2, 0, 3], fov: 46, shift: [0, 0], phoneShift: [0, 0], phoneReach: 1 },
  },
  {
    id: 'mountain', name: 'The promise', title: 'A promise from the gods',
    text: 'So people prayed, held rituals and believed. When the stone falls, they may set out *for the sacred mountain, shaped like a ring*.',
    side: 'left', layout: 'end', notes: [],
    camera: { position: [-4.4, 1.2, 10.6], target: [-2, 0, 3], fov: 46, shift: [0, 0], phoneShift: [0, 0], phoneReach: 1 },
  },
  {
    id: 'ocean', name: 'The blue ocean', title: 'Inside the mountain, an ocean',
    text: 'There, the energy stones never run out, and among them lies *an endless blue sea*.',
    side: 'left', layout: 'end', notes: [],
    camera: { position: [13, 17, 50], target: [0, 0, 0], fov: 38, shift: [0, 0], phoneShift: [0, 0], phoneReach: 1 },
  },
  {
    id: 'system', name: 'One system', title: 'One system',
    text: 'Humans are one product of this ecosystem, *not its center*.',
    side: 'left', meteors: 'both',
    notes: [
      { id: 's1', text: 'Impacts release the energy', at: [-4.2, 7.4, 5.3], from: -0.28, to: 'impact' },
      { id: 's2', text: 'Stjörnur feed on the rocks', at: 'core', from: -0.22, to: 'devour' },
      { id: 's3', text: 'Their dust builds the ring', at: [9.5, 0.3, 17.5], from: -0.16, to: 'ring' },
      { id: 's4', text: 'The ring protects life', at: [2.6, 0.6, 9.65], from: -0.1, to: 'shield' },
    ],
    camera: { position: [13, 17, 50], target: [0, 0, 0], up: [-0.2, 1, 0], fov: 38, shift: [0.13, 0.0], phoneReach: 2.3 },
  },
]
