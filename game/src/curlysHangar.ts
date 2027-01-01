import type { State } from '../../text-game/src/types.ts'
import { place } from '../../text-game/src/story.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { OFFICER, OFFICER_LOOK } from './officerStop.ts'
import type { Shot } from './render.ts'
import type { Interactable, Vec } from './world.ts'
import { add, distance, scale, sub, vec } from './world.ts'

// Curly's hangar at Phillips Field (a3_hangar, #225): on the warn path, the officer unlocks Curly's hangar with his
// key ring from the arrest and lets Wade in ahead of him. The coil of yellow tie-down line sits on the workbench beside
// a coffee can of bolts. Wade hands him the piece he cut off Owen's sawhorse, the backward bowline still in it; the
// officer lays it beside the coil and pulls the free end off alongside it: the same yellow braid, the same blue tracer
// thread. The game reads the story's place and sends the scene's one note (`goInside`); whether the scene plays is the
// story's call (`a3_curly` routes here only on the warn path). Local x east, z south.

const W = 12
const D = 10

// Far enough in from the south door that the camera's arm stands in the room.
export const SPAWN = vec(0, 2.6)
export const SPAWN_FACING = Math.PI

// The workbench against the north wall, where the coil sits beside the coffee can of bolts.
export const BENCH_AT = vec(0, -3.2)
export const BENCH_H = 0.86
const LINE_Y = BENCH_H + 0.02

// The coil of yellow tie-down line on the west half of the bench, and the coffee can of bolts beyond it.
export const COIL_AT = vec(BENCH_AT.x - 0.55, BENCH_AT.z - 0.05)
export const CAN_AT = vec(BENCH_AT.x - 0.98, BENCH_AT.z - 0.12)

// The two strands laid side by side across the middle of the bench for the close-up:
// - The free end pulled east off the coil, running along z = BENCH_AT.z - 0.11.
// - Wade's cut piece laid parallel beside it along z = BENCH_AT.z + 0.06, with the backward bowline still tied in it
//   (loop on the east side, tail leaving the nip outside the loop).
export const BRAID = '#d9b52a'
export const TRACER = '#2554a3'
const BEAD = 0.032
const STEP = 0.024
const TRACER_EVERY = 3

const strand = (a: Vec, b: Vec): readonly Vec[] => {
  const n = Math.max(1, Math.ceil(distance(a, b) / STEP))
  return Array.from({ length: n + 1 }, (_, i) => add(a, scale(sub(b, a), i / n)))
}

const bead = (p: Vec, tracer = false, y = LINE_Y): Prop => ({
  box: { x: p.x, z: p.z, w: BEAD, d: BEAD },
  h: BEAD * 0.75,
  y,
  color: tracer ? TRACER : BRAID,
})

const braided = (pts: readonly Vec[], offset = 0): readonly Prop[] =>
  pts.map((p, i) => bead(p, (i + offset) % TRACER_EVERY === 1))

// The free end pulled off the coil, lying straight along the bench beside Wade's cut piece.
const COIL_Z = BENCH_AT.z - 0.11
export const coilEnd: readonly Vec[] = strand(vec(COIL_AT.x + 0.16, COIL_Z), vec(BENCH_AT.x + 0.48, COIL_Z))

// Wade's cut piece: a hand's width of standing part on the west, the nip, the bowline loop, and the tail outside it.
const CUT_Z = BENCH_AT.z + 0.06
export const CUT_NIP = vec(BENCH_AT.x + 0.16, CUT_Z)
export const CUT_LOOP_R = 0.095
export const CUT_LOOP_AT = vec(CUT_NIP.x + CUT_LOOP_R, CUT_Z)
export const CUT_TAIL_END = add(CUT_NIP, vec(-0.11, 0.14))

export const cutStanding: readonly Vec[] = strand(vec(COIL_AT.x + 0.24, CUT_Z), CUT_NIP)

const LOOP_BEADS = Math.ceil((2 * Math.PI * CUT_LOOP_R) / STEP)
export const cutLoop: readonly Vec[] = Array.from({ length: LOOP_BEADS }, (_, i) => {
  const a = (2 * Math.PI * i) / LOOP_BEADS
  return add(CUT_LOOP_AT, vec(CUT_LOOP_R * Math.cos(a), CUT_LOOP_R * Math.sin(a)))
})

export const cutTail: readonly Vec[] = strand(CUT_NIP, CUT_TAIL_END)

// Blue tracer flecks visible on the coil itself so the coil reads as the same line at any distance.
const COIL_R = 0.18
const coilTracer: readonly Prop[] = Array.from({ length: 6 }, (_, i): Prop => {
  const a = (2 * Math.PI * i) / 6
  return bead(add(COIL_AT, vec(COIL_R * 0.88 * Math.cos(a), COIL_R * 0.88 * Math.sin(a))), true, BENCH_H + 0.11)
})

export const matchProps: readonly Prop[] = [
  // The coil on the workbench and its blue tracer flecks.
  { box: { x: COIL_AT.x, z: COIL_AT.z, w: COIL_R * 2, d: COIL_R * 2 }, h: 0.12, y: BENCH_H, color: BRAID, shape: 'cylinder' },
  ...coilTracer,
  // The free end pulled off the coil.
  ...braided(coilEnd, 0),
  // Wade's cut piece laid beside it, with the backward bowline still in it.
  ...braided(cutStanding, 0),
  { box: { x: CUT_NIP.x, z: CUT_NIP.z, w: 0.065, d: 0.075 }, h: 0.04, y: LINE_Y - 0.005, color: BRAID },
  ...braided(cutLoop, 1),
  ...braided(cutTail, 2),
]

const HANGAR_TEX = 'textures/corrugated-hangar-metal-albedo.webp'

const wall = (x: number, z: number, w: number, d: number): Prop => ({
  box: { x, z, w, d },
  h: 4.2,
  color: '#b8b5ae',
  solid: true,
  occludes: true,
  roughness: 0.62,
  metalness: 0.35,
  texture: HANGAR_TEX,
  tile: [Math.max(1, Math.round(Math.max(w, d) / 2.5)), 2],
})

const wood = '#6b5038'

const hangarProps: readonly Prop[] = [
  // Corrugated walls and the big closed doors on the west side; personnel door on the south wall behind Wade.
  wall(0, -D / 2, W, 0.3),
  wall(-W / 4 - 0.45, D / 2, W / 2 - 0.9, 0.3),
  wall(W / 4 + 0.45, D / 2, W / 2 - 0.9, 0.3),
  { box: { x: 0, z: D / 2 - 0.08, w: 0.9, d: 0.16 }, h: 2.1, color: '#383430', solid: true },
  wall(-W / 2, 0, 0.3, D),
  wall(W / 2, 0, 0.3, D),
  // Big closed hangar doors on the east wall.
  { box: { x: W / 2 - 0.18, z: 0.6, w: 0.1, d: 5.4 }, h: 3.6, color: '#9c9a95', roughness: 0.62, metalness: 0.35, texture: HANGAR_TEX, tile: [2, 2] },
  // Oil drums and shelving along the west wall: Curly's winter clutter.
  { box: { x: -4.9, z: -2.4, w: 0.6, d: 0.6 }, h: 0.9, color: '#3c4d32', solid: true, shape: 'cylinder' },
  { box: { x: -4.9, z: -1.5, w: 0.6, d: 0.6 }, h: 0.9, color: '#6b3328', solid: true, shape: 'cylinder' },
  { box: { x: -4.9, z: 1.4, w: 0.9, d: 2.6 }, h: 1.8, color: '#4f4337', solid: true },
  // A spare ski propped against the east wall.
  { box: { x: 4.9, z: -2.8, w: 0.35, d: 2.2 }, h: 0.12, y: 0.06, color: '#2c2c2a', solid: true },
  // Bare overhead bulb over the workbench.
  { box: { x: BENCH_AT.x, z: BENCH_AT.z + 0.7, w: 0.14, d: 0.14 }, h: 0.14, y: 2.9, color: '#ffd9a8', glow: true },
  // The workbench, solid, and the coffee can of bolts beside the coil.
  { box: { x: BENCH_AT.x, z: BENCH_AT.z, w: 2.4, d: 0.8 }, h: BENCH_H, color: wood, solid: true },
  { box: { x: CAN_AT.x, z: CAN_AT.z, w: 0.16, d: 0.16 }, h: 0.18, y: BENCH_H, color: '#8f3024', shape: 'cylinder' },
  ...matchProps,
]

// The officer stands at the east end of the workbench, turned toward Wade and the bench.
export const OFFICER_AT = vec(1.15, -2.2)

const figures: readonly Figure[] = [{ id: OFFICER, ...OFFICER_LOOK, at: OFFICER_AT, facing: -0.6, activity: 'stand' }]

export const BENCH_SPOT: Interactable = { id: OFFICER, x: 0.1, z: -2.2, r: 2.0, prompt: 'Hand him the line' }

export const hangarSpot = (s: State, id: string): boolean => place(s) === 'bushStrip' && id === BENCH_SPOT.id

export const curlysHangar: Space = {
  id: 'curlysHangar',
  act: 'Act 3: Deep Winter',
  place: 'bushStrip',
  name: "Curly's hangar",
  interior: true,
  size: { w: W, d: D },
  ground: '#5a5b58',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props: hangarProps,
  figures,
  spots: [BENCH_SPOT],
}

// The close-up over the workbench: the coil, the free end pulled off it, and Wade's cut piece with the backward bowline
// laid right beside it, the yellow braid and blue tracer thread reading clearly at every tier.
export const LINE_MATCH_SHOT: Shot = {
  eye: [BENCH_AT.x - 0.05, BENCH_H + 0.68, BENCH_AT.z + 0.64],
  at: [BENCH_AT.x - 0.05, BENCH_H + 0.04, BENCH_AT.z - 0.02],
}

export type HangarLook = 'lineMatch'

export const lineMatchShot = (look: string | undefined, space: string): Shot | undefined =>
  look === 'lineMatch' && space === 'curlysHangar' ? LINE_MATCH_SHOT : undefined
