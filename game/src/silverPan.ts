import type { State } from '../../text-game/src/types.ts'
import type { Figure, Prop } from './levels.ts'
import type { Pose } from './ambient.ts'
import { lookOf, poses } from './ambient.ts'
import type { Box, Vec } from './world.ts'
import { vec } from './world.ts'

// The Silver Pan, full (issue #46): the dressing that makes the bar read as a 1967 Fairbanks bar at 11 pm in July, and
// the look of the patrons the ambient schedule seats in it (ambient.ts). Everything here is in the bar space's own
// meters (levels.ts): x east, z south, the counter along the north wall at z -3.3 from x -5 to 2, the door at (0, 4.4).
// Gray-box primitives only, so there is no third-party art (docs/art/assets.md). The neon and the tin signs are for
// made-up brands and carry no lettering.
//
// This file imports levels.ts for types only: levels.ts can spread `dressing` into the bar's props without a cycle.

// Where the room's activities are, for the slots in ambient.ts and the interactions in barTalk.ts.
export const POOL_TABLE: Vec = vec(-3.9, -0.9)
export const CARD_TABLE: Vec = vec(-4.2, 1.8)
export const BOOTH: Vec = vec(4.9, 3.6)
export const JUKEBOX: Vec = vec(5.55, -0.5)
// Wade's guitar case, on the floor by his chair (levels.ts): where he plays after the talk.
export const GUITAR: Vec = vec(3.6, 2.3)
// The free stool Owen sits on to order, one down from Hank's taps.
export const ORDER_STOOL: Vec = vec(-0.5, -2.35)
export const STOOL_XS: readonly number[] = [-4.5, -3.5, -2.5, -1.5, -0.5, 0.5, 1.5]
export const STOOL_Z = -2.35
// The solid bar a bottle breaks on (levels.ts stands it in the room), the oil stove in the southwest corner, and the
// moose rack over the door, low enough to pull down: what the barfight's room is made of (barfight.ts).
export const COUNTER: Box = { x: -1.5, z: -3.3, w: 7, d: 0.9 }
export const STOVE: Box = { x: -5.2, z: 4.1, w: 0.7, d: 0.7 }
export const MOOSE_RACK: Vec = vec(0, 4.5)

const brass = '#b8913e'
const darkWood = '#3a2416'
const tungsten = '#ffb877'
const bulbGlow = '#ffe2a0'
const smokeColor = '#d8b88c'

const flat = (x: number, z: number, w: number, d: number, color: string, roughness?: number): Prop => ({
  box: { x, z, w, d },
  h: 0.02,
  color,
  flat: true,
  ...(roughness !== undefined ? { roughness } : {}),
})

// On a wall: a thin slab at height y, h tall.
const hung = (x: number, z: number, w: number, d: number, y: number, h: number, color: string, glow?: true, roughness?: number): Prop => ({
  box: { x, z, w, d },
  h,
  y,
  color,
  ...(glow ? { glow } : {}),
  ...(roughness !== undefined ? { roughness } : {}),
})

// A warm 2700 K pendant fixture: cord, conical shade, and glowing bulb with a practical omni light pool.
const pendant = (x: number, z: number, intensity: number, range: number): readonly Prop[] => [
  hung(x, z, 0.02, 0.02, 2.4, 0.6, '#26211c', undefined, 0.75),
  { box: { x, z, w: 0.6, d: 0.6 }, h: 0.3, y: 2.1, color: '#3f4a3a', shape: 'cone', roughness: 0.52 },
  {
    ...hung(x, z, 0.24, 0.24, 2.06, 0.06, bulbGlow, true),
    light: { color: tungsten, intensity, range, offsetY: -0.1 },
  },
]

// Subtle low-opacity additive dust/cigarette smoke shaft descending from a pendant lamp.
const smokeShaft = (x: number, z: number, bottomY = 0.78, topY = 2.08, width = 1.5): Prop => ({
  box: { x, z, w: width, d: width },
  h: topY - bottomY,
  y: bottomY,
  color: smokeColor,
  shape: 'cone',
  opacity: 0.065,
  additive: true,
})

const bottleColors = ['#7a522c', '#3d5a34', '#c9c2a8', '#5a2e22']

// The dressing, piece by piece, named the way the ticket lists it.
export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // The long bar: a worn satin-varnished top with a lip, and the brass foot rail along its front.
  bar: [{ box: { x: -1.5, z: -3.3, w: 7.2, d: 1.0 }, h: 0.06, y: 1.1, color: '#322014', roughness: 0.42 }],
  brassRail: [{ box: { x: -1.5, z: -2.78, w: 7.0, d: 0.06 }, h: 0.06, y: 0.22, color: brass, roughness: 0.42, metalness: 0.65 }],
  // Lower worn-wood wainscoting along the perimeter walls, breaking for the south door.
  wainscoting: [
    { box: { x: 0, z: -4.83, w: 11.6, d: 0.04 }, h: 1.15, color: '#4a3728', roughness: 0.68 },
    { box: { x: -5.83, z: 0, w: 0.04, d: 9.6 }, h: 1.15, color: '#4a3728', roughness: 0.68 },
    { box: { x: 5.83, z: 0, w: 0.04, d: 9.6 }, h: 1.15, color: '#4a3728', roughness: 0.68 },
    { box: { x: -3.4, z: 4.83, w: 4.8, d: 0.04 }, h: 1.15, color: '#4a3728', roughness: 0.68 },
    { box: { x: 3.4, z: 4.83, w: 4.8, d: 0.04 }, h: 1.15, color: '#4a3728', roughness: 0.68 },
  ],
  // The back bar: a shelf, the mirror behind it, a row of bottles, and the gold pans along the top.
  backBar: [{ box: { x: -1.5, z: -4.3, w: 7.6, d: 0.25 }, h: 0.05, y: 0.95, color: darkWood, roughness: 0.68 }],
  mirror: [{ ...hung(-1.25, -4.39, 3.0, 0.02, 1.0, 0.55, '#b9c3c6'), roughness: 0.35, metalness: 0.5 }],
  bottles: Array.from({ length: 22 }, (_, i): Prop => ({
    box: { x: -4.8 + i * 0.3, z: -4.28, w: 0.09, d: 0.09 },
    h: 0.28 + (i % 3) * 0.04,
    y: 1.0,
    color: bottleColors[i % bottleColors.length],
    shape: 'cylinder',
    roughness: 0.38,
  })),
  goldPans: Array.from({ length: 6 }, (_, i): Prop => ({
    box: { x: -4.6 + i * 1.25, z: -4.6, w: 0.44, d: 0.44 },
    h: 0.05,
    y: 2.2,
    color: i % 2 ? '#9a8656' : '#8c7a52',
    shape: 'cylinder',
    roughness: 0.45,
    metalness: 0.55,
  })),
  // The till at the east end, and the taps where the second bartender stands.
  till: [{ box: { x: 1.45, z: -3.35, w: 0.45, d: 0.35 }, h: 0.32, y: 1.16, color: '#7d6a48', roughness: 0.44, metalness: 0.6 }],
  taps: [-4.05, -3.8, -3.55].map((x): Prop => ({
    box: { x, z: -3.55, w: 0.06, d: 0.06 },
    h: 0.26,
    y: 1.16,
    color: '#d7d2c4',
    shape: 'cylinder',
    roughness: 0.38,
    metalness: 0.7,
  })),
  // Stools: seats people sit on, so not solid.
  stools: STOOL_XS.map((x): Prop => ({ box: { x, z: STOOL_Z, w: 0.38, d: 0.38 }, h: 0.7, color: '#5a2e24', shape: 'cylinder', roughness: 0.58 })),
  // A moose rack over the door, until someone in the barfight pulls it down (barfight.ts, rackHangs).
  mooseRack: [
    hung(0, 4.78, 0.3, 0.2, 2.3, 0.35, '#6b5640', undefined, 0.78),
    hung(-0.55, 4.8, 0.7, 0.08, 2.45, 0.35, '#d8c8a4', undefined, 0.78),
    hung(0.55, 4.8, 0.7, 0.08, 2.45, 0.35, '#d8c8a4', undefined, 0.78),
  ].map((p): Prop => ({ ...p, while: 'racked' })),
  // Photographs of dredges and riverboats, in dark frames, on the south and west walls.
  photos: [
    ...[-4.2, -3.3, 3.2, 4.1].map((x, i): Prop => ({
      ...hung(x, 4.82, 0.55, 0.03, 1.55, 0.42, '#e8e2d8', undefined, 0.62),
      texture: i % 2 === 0 ? 'textures/silver-pan-dredge.webp' : 'textures/silver-pan-riverboat.webp',
    })),
    ...[-3.6, 0.2].map((z, i): Prop => ({
      ...hung(-5.83, z, 0.03, 0.6, 1.6, 0.45, '#e8e2d8', undefined, 0.62),
      texture: i % 2 === 0 ? 'textures/silver-pan-riverboat.webp' : 'textures/silver-pan-dredge.webp',
    })),
  ],
  // The neon over the jukebox's corner, for a beer that never existed, and hand-painted tin wall plaques.
  neon: [hung(4.4, -4.82, 1.1, 0.05, 2.2, 0.32, '#d87042', true)],
  tinSigns: [
    { ...hung(-5.82, -2.6, 0.03, 0.7, 1.7, 0.5, '#e8e2d8', undefined, 0.52), texture: 'textures/silver-pan-tin-sign.webp', metalness: 0.25 },
    { ...hung(5.82, 2.0, 0.03, 0.6, 1.7, 0.45, '#ddd6c8', undefined, 0.52), texture: 'textures/silver-pan-tin-sign.webp', metalness: 0.25 },
  ],
  // The jukebox against the east wall, lit from the front with a warm practical amber pool.
  jukebox: [
    { box: { x: JUKEBOX.x, z: JUKEBOX.z, w: 0.55, d: 0.9 }, h: 1.45, color: '#6b422e', solid: true, roughness: 0.48 },
    { box: { x: JUKEBOX.x, z: JUKEBOX.z, w: 0.55, d: 0.9 }, h: 0.18, y: 1.45, color: '#8a603a', shape: 'cylinder', roughness: 0.45 },
    {
      ...hung(JUKEBOX.x - 0.29, JUKEBOX.z, 0.04, 0.7, 0.7, 0.5, '#ffd496', true),
      light: { color: tungsten, intensity: 0.85, range: 4.0, offsetY: 0.1 },
    },
  ],
  // The pool table under its hanging lamp.
  poolTable: [
    { box: { x: POOL_TABLE.x, z: POOL_TABLE.z, w: 2.2, d: 1.2 }, h: 0.78, color: '#3e291c', solid: true, roughness: 0.62 },
    { box: { x: POOL_TABLE.x, z: POOL_TABLE.z, w: 2.0, d: 1.0 }, h: 0.02, y: 0.78, color: '#355a40', flat: true, roughness: 0.88 },
  ],
  hangingLamp: [...pendant(POOL_TABLE.x, POOL_TABLE.z, 1.1, 5.5)],
  // Warm 2700 K tungsten pendants over the bar counter and the main table.
  pendantLamps: [
    ...pendant(-3.0, -3.2, 1.0, 5.0),
    ...pendant(0.2, -3.2, 1.0, 5.0),
    ...pendant(2.8, 1.2, 0.9, 5.0),
  ],
  // Subtle low-opacity additive dust/cigarette smoke shafts descending from each pendant lamp.
  smokeShafts: [
    smokeShaft(POOL_TABLE.x, POOL_TABLE.z),
    smokeShaft(-3.0, -3.2, 1.16, 2.08, 1.4),
    smokeShaft(0.2, -3.2, 1.16, 2.08, 1.4),
    smokeShaft(2.8, 1.2),
  ],
  // The card game in progress on the free table: the pot, a deck, and the two hands.
  cardTable: [
    { ...flat(CARD_TABLE.x, CARD_TABLE.z, 0.22, 0.16, '#e8e1d2', 0.82), y: 0.8 },
    { ...flat(CARD_TABLE.x + 0.2, CARD_TABLE.z - 0.1, 0.09, 0.13, '#e8e1d2', 0.82), y: 0.8 },
    { ...flat(CARD_TABLE.x, CARD_TABLE.z - 0.45, 0.3, 0.12, '#e8e1d2', 0.82), y: 0.8 },
    { ...flat(CARD_TABLE.x, CARD_TABLE.z + 0.45, 0.3, 0.12, '#e8e1d2', 0.82), y: 0.8 },
  ],
  // The dartboard on the north wall east of the back bar.
  dartboard: [
    hung(3.0, -4.82, 0.46, 0.04, 1.5, 0.46, '#2a2a24', undefined, 0.85),
    hung(3.0, -4.79, 0.2, 0.04, 1.63, 0.2, '#9e4436', undefined, 0.82),
  ],
  // The booth in the southeast corner: a satin-wood table between two worn-vinyl benches with high backs.
  booth: [
    { box: { x: BOOTH.x, z: BOOTH.z, w: 0.9, d: 0.8 }, h: 0.75, color: '#4a3324', solid: true, roughness: 0.52 },
    { box: { x: BOOTH.x, z: 4.45, w: 1.4, d: 0.5 }, h: 0.45, color: '#5a3028', roughness: 0.58 },
    { box: { x: BOOTH.x, z: 4.78, w: 1.4, d: 0.12 }, h: 1.1, color: '#4a2e22', solid: true, roughness: 0.64 },
    { box: { x: BOOTH.x, z: 2.75, w: 1.4, d: 0.5 }, h: 0.45, color: '#5a3028', roughness: 0.58 },
    { box: { x: BOOTH.x, z: 2.45, w: 1.4, d: 0.12 }, h: 1.1, color: '#4a2e22', solid: true, occludes: true, roughness: 0.64 },
  ],
  // The oil stove in the southwest corner and its pipe.
  oilStove: [
    { box: STOVE, h: 0.9, color: '#2e2a26', solid: true, shape: 'cylinder', roughness: 0.56, metalness: 0.45 },
    { box: { x: -5.2, z: 4.1, w: 0.15, d: 0.15 }, h: 1.9, y: 0.9, color: '#262320', shape: 'cylinder', roughness: 0.58, metalness: 0.45 },
  ],
  // The coat hooks west of the door, heavy with jackets, and the pay phone east of it.
  coatHooks: [
    hung(-2.2, 4.8, 1.6, 0.06, 1.75, 0.06, darkWood, undefined, 0.72),
    ...([
      [-2.8, '#6b3e2e'],
      [-2.25, '#4a5a3a'],
      [-1.7, '#7a6a4a'],
    ] as const).map(([x, c]) => hung(x, 4.7, 0.45, 0.18, 0.95, 0.8, c, undefined, 0.88)),
  ],
  payPhone: [hung(1.6, 4.78, 0.3, 0.2, 1.2, 0.55, '#2a2a2a', undefined, 0.48)],
  // A scuffed painterly wood floor, damp checkered linoleum behind the bar, and sawdust along the rail.
  floor: [
    { ...flat(0, 0, 11.8, 9.8, '#d8c8b6', 0.72), texture: 'textures/wood-floor-albedo.webp', tile: [5, 4] },
    { ...flat(-1.5, -4.25, 7.4, 1.0, '#cfc8bc', 0.45), y: 0.005, texture: 'textures/flooded-linoleum-albedo.webp', tile: [4, 1] },
    { ...flat(-1.5, -2.2, 7.0, 0.8, '#8a6c48', 0.88), y: 0.005 },
  ],
  // Windows on the west wall, and the low sun they lay on the boards.
  windows: [
    hung(-5.84, -1.0, 0.05, 1.2, 1.0, 1.1, '#ffcf8a', true),
    hung(-5.84, 2.6, 0.05, 1.2, 1.0, 1.1, '#ffcf8a', true),
    flat(-4.9, 0.4, 1.0, 1.4, '#c98d55', 0.75),
    flat(-4.7, 3.7, 0.9, 1.2, '#c98d55', 0.75),
  ],
}

export const dressing: readonly Prop[] = Object.values(pieces).flat()

// The shared Silver Pan interior — counter, back bar with its lights, card table, and dressing — used by Prologue
// `bar`, Act 1 `pan`, and Act 2 `steak` so every visit stands in the same room.
export const interior: readonly Prop[] = [
  { box: COUNTER, h: 1.1, color: '#3e2618', solid: true, occludes: true },
  { box: { x: -1.5, z: -4.6, w: 8, d: 0.4 }, h: 2.2, color: '#4a2f1e', solid: true },
  { box: { x: -3, z: -4.55, w: 1.4, d: 0.3 }, h: 0.35, y: 1.6, color: '#c7a24a', glow: true },
  { box: { x: 0.5, z: -4.55, w: 1.4, d: 0.3 }, h: 0.35, y: 1.6, color: '#8fb7a0', glow: true },
  { box: { x: CARD_TABLE.x, z: CARD_TABLE.z, w: 1.3, d: 1.3 }, h: 0.8, color: '#6e4a30', solid: true, shape: 'cylinder' },
  ...dressing,
]

// What each patron is doing, by their slot, for the poses and the tests: the slots are ambient.ts's.
export type Doing = 'tending' | 'cards' | 'pool' | 'jukebox' | 'booth' | 'asleep' | 'drinking'

export const doingAt = (slot: string): Doing => {
  const kind = slot.replace(/^silverPan\./, '').split('.')[0].replace(/\d+$/, '')
  const by: Readonly<Record<string, Doing>> = { tap: 'tending', table: 'cards', pool: 'pool', jukebox: 'jukebox', booth: 'booth', end: 'asleep' }
  return by[kind] ?? 'drinking'
}

// The patrons the schedule seats in the bar now, as figures the renderer can stand: one per placed pose, wearing
// their look, at their slot. They are the ambient people, not the space's own figures, so they never block the
// player and ambient.ts keeps placing them.
export const patrons = (s: State, seed: number): readonly Figure[] =>
  poses(s, seed, 0)
    .filter((p: Pose) => p.space === 'bar')
    .map((p) => ({ id: p.who, at: p.at, facing: p.yaw, activity: p.activity, ...lookOf(p.who) }))
