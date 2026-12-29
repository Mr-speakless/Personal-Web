/** Hand-tunable settings of the COVID-19 dashboard (/work/covid19). */
export const covid = {
  playback: {
    /** Most frames in one run through the selected dates; longer ranges skip days. */
    frames: 160,
    /** Shortest time a frame stays on screen, in milliseconds. */
    frameMs: 90,
    /** Frames requested ahead of the one on screen. */
    preload: 6,
  },
  /** Regions selected when a level is opened for the first time. */
  preselected: 8,
  /** Dates sampled across the range to fit the "whole period" colours. Each costs two small requests. */
  scaleSamples: 12,
}
