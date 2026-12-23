/**
 * Tunables for the Stjörnur 3D world (features/stjornur). Lengths are scene units: the planet's
 * radius is 10, everything else is relative to it. Angles are radians, times are seconds.
 */
export const world = {
  /** Scroll length of one chapter, in viewport heights. Larger = slower, longer camera moves. */
  chapterHeightVh: 165,
  /** 0–0.5. Share of each chapter's scroll at either end during which the camera rests. */
  dwell: 0.24,
  /** Seconds the camera takes to catch up with the scroll position (exponential follow). */
  cameraFollow: 0.32,
  /** Orbit added per pixel of drag, and the vertical limit. */
  drag: { radPerPx: 0.0052, maxPitch: 0.75 },
  /** Highest device pixel ratio that is rendered; lowered automatically on slow machines. */
  maxPixelRatio: { desktop: 1.5, phone: 1.5, min: 0.8 },

  sun: { direction: [-0.78, 0.40, 0.48] as const, color: 0xeaf4ff, intensity: 7 },
  /** The energy colour of the ore, the creatures and the atmosphere (linear multipliers go above 1 to bloom). */
  energy: 0x3fd8ea,
  planet: { radius: 10, atmosphere: 1.055, cloudRadPerSecond: 0.0045 },
  /**
   * The ring. Every value can be tried out live: open /work/stjornur/?tune on the dev server, move the
   * sliders, copy the result and paste it here.
   */
  ring: {
    /** Radii of the ring, and how fast it turns (rad/s). */
    inner: 13.2, outer: 25.5, radPerSecond: 0.012,
    /** Half height of the slab, and number of sheets it is drawn with. */
    thickness: 0.69, layers: { desktop: 7, phone: 5 },
    look: {
      /** Colours near the planet, in the middle and outside; `middleAt` and `outerAt` (0–1 across the ring): where the middle colour is reached and where the outer one starts. */
      colorInner: '#7fa3b4', colorMiddle: '#d3e8f3', colorOuter: '#bdd3e4', middleAt: 0.30, outerAt: 0.66,
      /** Light on the sunny side, and light that reaches the shaded parts. */
      brightness: 0.42, fill: 1.2,
      /** Exponent on the brightness of the ringlets. Higher = darker, stronger lines. */
      contrast: 1.7,
      /** Multiplies how much of the background the ring covers. */
      opacity: 1.05,
      /** Cloudy patches in density, height and colour. 0 = even discs, 1 = woolly. */
      clumps: 0.27,
      /** Fine grain along the orbit, and shadows that clumps and ringlets throw on each other. */
      grain: 0.35, relief: 0.35,
      /** Stretches patches and grain along the orbit. 1 = round patches, 5 = long streaks. */
      stretch: 4.3,
      /** Waves along the edges of the gaps, raised by the shepherd moons. */
      waves: 0.5,
      /** How far the foreground goes out of focus. */
      blur: 0.8,
      /** Energy close to the planet: colour, strength, how far it reaches (0–1 across the ring), and glowing spots all over the ring. */
      glowColor: '#3fd8ea', glow: 2.4, glowReach: 0.72, spots: 0.5,
      /** Stones on the ring: how bright, and which share of them is shown. */
      rockLight: 3.65, rockAmount: 0.48,
      /** Ringlets: multiplies their width and how much they differ, softens their edges, and picks another random order. */
      lineWidth: 1, lineContrast: 0.79, lineSoftness: 1, seed: 7,
      /**
       * Zones from the planet outwards, after Saturn's. `at`: start (0–1); `width`: typical width of one ringlet;
       * `density` and `light`: opacity and brightness; `dv` and `lv`: how much these two differ between ringlets.
       */
      zones: [
        { at: 0.000, width: 0.0100, density: 0.06, dv: 0.8, light: 0.50, lv: 0.3 },
        { at: 0.050, width: 0.0060, density: 0.22, dv: 0.6, light: 0.52, lv: 0.4 },
        { at: 0.150, width: 0.0120, density: 0.40, dv: 0.4, light: 0.60, lv: 0.3 },
        { at: 0.225, width: 0.0030, density: 0.74, dv: 0.3, light: 0.74, lv: 0.4 },
        { at: 0.300, width: 0.0300, density: 0.90, dv: 0.08, light: 0.88, lv: 0.12 },
        { at: 0.420, width: 0.0050, density: 0.88, dv: 0.12, light: 0.82, lv: 0.28 },
        { at: 0.480, width: 0.0400, density: 0.95, dv: 0.04, light: 0.96, lv: 0.06 },
        { at: 0.622, width: 0.0090, density: 0.46, dv: 0.9, light: 0.45, lv: 0.2 },
        { at: 0.660, width: 0.0060, density: 0.62, dv: 0.3, light: 0.68, lv: 0.3 },
        { at: 0.705, width: 0.0450, density: 0.80, dv: 0.06, light: 0.80, lv: 0.08 },
        { at: 0.868, width: 0.0060, density: 0.29, dv: 0.9, light: 0.45, lv: 0.2 },
        { at: 0.880, width: 0.0200, density: 0.72, dv: 0.12, light: 0.74, lv: 0.12 },
        { at: 0.940, width: 0.0200, density: 0.12, dv: 0.9, light: 0.45, lv: 0.2 },
        { at: 0.968, width: 0.0040, density: 0.34, dv: 0.5, light: 0.70, lv: 0.3 },
        { at: 0.980, width: 0.0500, density: 0.00, dv: 0.0, light: 0.45, lv: 0.0 },
      ],
    },
    /** Dust that hangs around the ringlets, in the colours of the ring. `middle` and `front`: density where the ring is in focus and close to the camera; more hides more lines.
     *  `puff`: 0 = even veil, 1 = separate clouds; `glow`: energy inside it. `steps`: how finely the light is followed through it; `resolution`: size of the buffer it is drawn in. */
    haze: { thickness: 0.82, middle: 0.06, front: 0.75, brightness: 0.8, puff: 0.6, glow: 1.6, steps: { desktop: 20, phone: 12 }, resolution: 0.36 },
  },
  /** Escaping energy: number of active regions with magnetic loops, and overall brightness. */
  corona: { regions: 42, power: 1 },

  creature: {
    /** Where the featured Stjörnur floats, and its radius. */
    position: [5.2, 1.1, 18.2] as const,
    scale: 0.3,
    /** Heading of the hole's axis; the ore flies in from the planet and dust leaves towards the viewer. */
    yaw: -0.85,
    /** The outer shell turns slowly; the inner layer rotates at high speed (rad/s). */
    shellSpin: -0.1,
    innerSpin: 2.4,
    /** Emissive strength of the flash ring and of the teeth plate. */
    flashGlow: 1.25,
    teethGlow: 0.95,
    /** Rest of the herd that lives in the ring. */
    herd: { desktop: 20, phone: 12 },
  },

  meteor: {
    /** Seconds between automatic strikes in the chapters that show them, and the flight time. */
    interval: 3.4,
    flight: 2.1,
  },
  /** Seconds for one full devouring cycle (approach, grinding, dust). */
  devourCycle: 9,

  /** Rocks thrown from the surface that settle into orbit before the ring exists. */
  swarm: { desktop: 13000, phone: 3600 },
  /** Gravity of the featured creature: reach relative to its size, how far light is drawn in (0–0.4; above 0.4 the
   *  background folds over like around a black hole), twist in radians, and the ripple while it feeds. */
  lens: { radius: 1.42, strength: 0.2, twist: 0.08, ripple: 0.012 },
  /** The rock the camera follows out of the atmosphere: scroll range inside Escape → Debris (0–1), radius of the rock, distance of the camera while it travels along, and in which part of the range it leaves, travels, and pulls back.
   *  `auto`: this share of the shot plays by itself, `delay` seconds after the strike, over `seconds`. */
  flight: { from: 0.08, to: 0.95, size: 0.115, distance: 0.82, catchUp: [0.10, 0.46], pullBack: [0.50, 1.0], auto: { delay: 0.9, seconds: 7.5, share: 0.5 } },
  /** Depth of field: blur radius in fractions of the screen height, and number of samples. */
  focus: { creature: 0.014, devour: 0.006, samples: { desktop: 40, phone: 22 } },
  ringRocks: { desktop: 4200, phone: 1200 },
  dust: { desktop: 26000, phone: 9000 },

  post: { exposure: 1.0, bloom: 0.4, bloomRadius: 0.62, bloomThreshold: 1.0, vignette: 0.42, grain: 0.028 },
}

/** The sliding fresco below the 3D world. */
export const fresco = {
  /** How far the narration trails behind the picture: 0 = glued to it, 0.3 = clearly slower. */
  lag: 0.12,
  /** Opacity of the lines that are not being told. */
  quiet: 0.35,
  /** How long the picture keeps gliding after the mouse lets go, in milliseconds (time constant). */
  glideMs: 325,
}
