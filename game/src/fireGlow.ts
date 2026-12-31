import { hash } from './campGround.ts'

// The wreck's fire at night (engineOut.ts, FIRE_AT): the light it throws on the snow and the embers it sends up, each a
// pure function of the game's clock, so a frame at a given second is always the same. The light only ever adds to the
// scene's own, so it cannot pull the shadow floor down (docs/art/README.md, Light). `calm` is reduced motion: the light
// holds at its middle and the embers hang where they are.

export type Firelight = Readonly<{ color: string; intensity: number }>

// The coals at the bottom of a flicker, the flame at the top, in kelvin.
export const KELVIN = [2200, 2600] as const

// Assumed: the middle of the flicker and how far it swings either side, low enough that the snow at the stones keeps its
// color, and the reach of the pool: the fire, Lucy beside it and the cabin door.
export const GLOW = 1.1
export const SWING = 0.22
export const GLOW_RANGE = 9
export const GLOW_HEIGHT = 0.8

const byte = (v: number): string => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')

// A black body's sRGB color between 1900 and 6600 K, after Tanner Helland's fit: red is full, blue nearly gone.
export const kelvin = (k: number): string => {
  const h = k / 100
  return `#ff${byte(99.4708 * Math.log(h) - 161.1196)}${byte(138.5177 * Math.log(h - 10) - 305.0448)}`
}

// Three slow waves that never line up, all under 3 Hz so the flicker is never a flash. Hertz, share, phase.
export const WAVES = [
  [0.43, 0.5, 0],
  [1.13, 0.3, 1.7],
  [2.37, 0.2, 4.1],
] as const

// The flicker at `t`, from -1 to 1.
const flicker = (t: number): number => WAVES.reduce((sum, [hz, share, phase]) => sum + share * Math.sin(2 * Math.PI * hz * t + phase), 0)

export const firelight = (t: number, calm: boolean): Firelight => {
  const f = calm ? 0 : flicker(t)
  const [lo, hi] = KELVIN
  return { color: kelvin(lo + ((f + 1) / 2) * (hi - lo)), intensity: GLOW + SWING * f }
}

// --- Embers ----------------------------------------------------------------------------------------------------------

// Sparse: one draw each, against the 1,500 of docs/perf.md.
export const EMBERS = 14
export const EMBER_SIZE = 0.025

// Assumed: an ember leaves the flame's tip and climbs two meters or so in four to seven seconds, drifting as it goes.
export const EMBER_FROM = 0.45
export const EMBER_RISE = [1.6, 2.6] as const
export const EMBER_LIFE = [4, 7] as const
export const EMBER_DRIFT = 0.6

const between = ([lo, hi]: readonly [number, number], k: number): number => lo + (hi - lo) * k

// Where an ember is, in meters from the middle of the fire on the ground, and how brightly it still glows.
export type Ember = Readonly<{ x: number; y: number; z: number; alpha: number }>

// Ember `i` at `t`: it catches at the flame, slows as it climbs and is out before it starts again, on a new path.
export const emberAt = (i: number, t: number, calm: boolean): Ember => {
  const lives = (calm ? 0 : t) / between(EMBER_LIFE, hash(i, 1)) + hash(i, 2)
  const life = Math.floor(lives)
  const u = lives - life
  const way = 2 * Math.PI * hash(i, life + 3)
  const out = 0.08 + EMBER_DRIFT * hash(life + 5, i) * u
  const curl = way + 1.5 * u
  return {
    x: Math.cos(curl) * out,
    y: EMBER_FROM + between(EMBER_RISE, hash(i, life + 7)) * u * (1.4 - 0.4 * u),
    z: Math.sin(curl) * out,
    alpha: Math.min(1, u / 0.1) * (1 - u),
  }
}
