import type { SceneId, State } from '../../text-game/src/types.ts'
import { ICE_JAM_SCENES, iceJamStage, menu } from '../../text-game/src/story.ts'
import { iceJam as iceJamOutcome } from '../../text-game/src/logic.ts'
import type { Figure, Prop, Space } from './levels.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'

export { ICE_JAM_SCENES }

// Act 4: Breakup — the river ice jam above Eli and Lucy's fish camp (#5).
//
// In May 1968 the river ice is groaning. On the route where Wade earned it (`iceJam(s) === 'stopped'`), Eli brings him
// in by boat at dawn through the floes and they find Major Dekker on the jam with a satchel of demolition charges
// signed out in Wade's name. Wade pursues him across the open black-water lead (jump the lead or cross by the anchored
// drift logs), confronts him against the frozen mud cutbank (shoulder charge or talk him down), and races to the
// burning safety fuse wedged under the biggest slab (pull the blasting cap, cut the fuse, or freeze until Eli yells).
// On the blown route (`iceJam(s) === 'blown'`), the jam has already gone up in the night and Wade watches from the
// bluff, too late.
//
// The game sends the scenes' own notes and reads their menus; nothing here copies scene prose or re-implements story
// gates. Local x east, z south: the river runs east-west, Eli's boat is moored at the south-west pan edge, the open
// black-water lead splits the jam along z = 2, the anchored drift logs bridge it on the east, the charges sit wedged
// under the big heaved slab on the north-west pan, and the steep frozen cutbank rises along the north rim.

export const isIceJamScene = (scene: SceneId): boolean => ICE_JAM_SCENES.includes(scene)

const W = 44
const D = 36

export const SPAWN = vec(-8, 10)

// Key landmarks across the breakup river jam.
export const BOAT_AT = vec(-11.5, 11.2)
export const ELI_BOAT = vec(-10.0, 10.2)
export const ELI_JAM = vec(-2.4, -3.0)
export const ELI_OVER = vec(0.4, -9.2)
export const MAJOR_START = vec(-1.0, -3.5)
export const MAJOR_BANK = vec(2.0, -10.8)
export const CHARGES_AT = vec(-5.0, -5.8)

// Where Wade lands on the north pan after crossing the open lead, or when resuming directly into a later scene.
export const JUMP_LAND = vec(-2.0, -1.5)
export const LOGS_LAND = vec(8.5, -1.5)
export const BANK_ENTRY = vec(1.2, -7.5)
export const CHARGES_ENTRY = vec(-4.2, -3.2)

export const entryFor = (s: State): Readonly<{ at: Vec; facing: number }> => {
  const stage = iceJamStage(s)
  if (stage === 'chaseJump') return { at: JUMP_LAND, facing: Math.PI }
  if (stage === 'chaseLogs') return { at: LOGS_LAND, facing: -2.4 }
  if (stage === 'struggle' || stage === 'struggleDone' || stage === 'aftermath') return { at: BANK_ENTRY, facing: Math.PI }
  if (stage === 'defuse' || stage === 'defuseDone') return { at: CHARGES_ENTRY, facing: Math.PI }
  return { at: SPAWN, facing: SPAWN_FACING }
}

export const crossedLead = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stage === 'chaseJump' || stage === 'chaseLogs'
}

// Interactable spots staged across the ice jam.
export const JAM_SPOT: Interactable = { id: 'jam', x: -4.0, z: 7.0, r: 2.4, prompt: 'Spot the Major on the jam' }
export const SPAWN_FACING = angleTo(SPAWN, JAM_SPOT)
export const BLUFF_SPOT: Interactable = { id: 'bluff', x: -6.0, z: 9.0, r: 2.4, prompt: 'Look out over the river' }
export const LEAD_SPOT: Interactable = { id: 'lead', x: -2.0, z: 4.2, r: 2.2, prompt: 'Jump the open water' }
export const LOGS_SPOT: Interactable = { id: 'logs', x: 8.5, z: 4.2, r: 2.2, prompt: 'Cross by the drift logs' }
export const CUTBANK_SPOT: Interactable = { id: 'cutbank', x: 2.0, z: -9.0, r: 2.4, prompt: 'Close in on the Major' }
export const MAJOR_SPOT: Interactable = { id: 'major', x: 2.0, z: -9.0, r: 2.4, prompt: 'Confront Major Dekker' }
export const SATCHEL_SPOT: Interactable = { id: 'satchel', x: 1.2, z: -9.2, r: 2.2, prompt: 'Take the satchel' }
export const CHARGES_SPOT: Interactable = { id: 'charges', x: -4.2, z: -4.8, r: 2.4, prompt: 'Check the lit charges' }
export const AFTERMATH_SPOT: Interactable = { id: 'aftermath', x: 1.4, z: -8.8, r: 2.4, prompt: 'Listen to the Major' }

const stopped = (s: State): boolean => iceJamOutcome(s) === 'stopped'

export const fuseLit = (s: State): boolean => iceJamStage(s) === 'defuse'

// Which spots are active at this story state. Each scene exposes only the spot(s) that advance it, so the chase
// places the jump crossing and the drift-log crossing in two different parts of the jam.
export const iceJamSpot = (s: State, id: string): boolean => {
  const stage = iceJamStage(s)
  if (stage === 'arrival') return stopped(s) ? id === JAM_SPOT.id : id === BLUFF_SPOT.id
  if (stage === 'chase') return id === LEAD_SPOT.id || id === LOGS_SPOT.id
  if (stage === 'chaseJump' || stage === 'chaseLogs') return id === CUTBANK_SPOT.id
  if (stage === 'struggle') return id === MAJOR_SPOT.id
  if (stage === 'struggleDone') return id === SATCHEL_SPOT.id
  if (stage === 'defuse' || stage === 'defuseDone') return id === CHARGES_SPOT.id
  if (stage === 'aftermath') return id === AFTERMATH_SPOT.id
  return false
}

export type IceJamUse = Readonly<{ notes: readonly string[]; back?: string }>

const allNotes = (s: State): readonly string[] => menu(s).options.map((o) => o.note)

export const useIceJamSpot = (s: State, id: string): IceJamUse | undefined => {
  if (!iceJamSpot(s, id)) return undefined
  const stage = iceJamStage(s)
  if (stage === 'chase') {
    if (id === LEAD_SPOT.id) return { notes: ['jump'], back: 'Step back.' }
    if (id === LOGS_SPOT.id) return { notes: ['logs'], back: 'Step back.' }
  }
  // Confronting the Major and defusing the lit fuse allow no stepping back.
  if (stage === 'struggle' || stage === 'defuse') return { notes: allNotes(s) }
  return { notes: allNotes(s), back: 'Step back.' }
}

const ice = '#c8d2d6'
const iceShade = '#b4c1c7'
const iceBright = '#d6dfe3'
const iceRidge = '#a6b5bc'
const mud = '#4c3d30'
const mudLight = '#5e4c3b'
const spruce = '#2d3b2c'
const driftwood = '#5d4a36'
const driftwoodPale = '#705b43'
const hull = '#6b5038'
const crate = '#8c6e46'
const charge = '#8f382a'
const brass = '#c9a646'
const fuse = '#d4cbb8'

const pan = (x: number, z: number, w: number, d: number, color = ice, h = 0.25): Prop => ({
  box: { x, z, w, d },
  h,
  color,
  deck: true,
})

const ridge = (x: number, z: number, w: number, d: number, h: number, color = iceRidge): Prop => ({
  box: { x, z, w, d },
  h,
  y: 0.25,
  color,
  solid: true,
  occludes: h >= 1.2,
})

const edges: readonly Prop[] = [
  { box: { x: 0, z: -D / 2 - 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: 0, z: D / 2 + 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: -W / 2 - 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: W / 2 + 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', solid: true },
]

export const pieces: Readonly<Record<string, readonly Prop[]>> = {
  // The open black-water lead splitting the south landing pans from the main ice jam.
  lead: [{ box: { x: 0, z: 2.0, w: W, d: 2.4 }, h: 0.02, color: '#1f282b', flat: true }],
  // South landing ice pans where Eli brings the boat in.
  southPans: [
    pan(-6.0, 8.2, 13.0, 7.6, ice),
    pan(5.5, 7.6, 11.5, 6.8, iceShade),
    pan(-1.5, 4.4, 7.0, 2.2, iceBright),
    pan(8.5, 4.4, 5.2, 2.2, ice),
  ],
  // Anchored drift logs frozen into the east side of the jam, bridging the open lead.
  driftLogs: [
    { box: { x: 8.2, z: 2.0, w: 0.45, d: 6.4 }, h: 0.3, color: driftwood, deck: true },
    { box: { x: 8.9, z: 1.8, w: 0.42, d: 6.0 }, h: 0.28, color: driftwoodPale, deck: true },
    { box: { x: 9.6, z: 2.3, w: 0.38, d: 5.4 }, h: 0.26, color: driftwood, deck: true },
    { box: { x: 10.6, z: 1.4, w: 0.5, d: 4.0 }, h: 0.42, color: driftwoodPale },
  ],
  // Main jam ice pans on the north side of the lead, reaching the frozen cutbank.
  northPans: [
    pan(-1.5, -4.5, 16.0, 10.2, iceBright, 0.28),
    pan(8.5, -4.8, 9.0, 9.6, ice, 0.26),
    pan(-12.5, -4.2, 7.0, 8.4, iceShade, 0.24),
    pan(1.5, -10.4, 14.0, 3.6, ice, 0.26),
  ],
  // Heaved-up slabs and pressure ridges framing the jam without blocking the chase paths.
  heavedSlabs: [
    // The biggest slab on the jam, sheltering the dynamite charges wedged beneath its east face.
    ridge(-6.6, -6.6, 3.0, 2.2, 1.9, iceBright),
    ridge(-7.6, -6.2, 1.8, 2.8, 1.2, iceShade),
    // Outer pressure ridges along the west and east margins of the river channel.
    ridge(-15.5, -2.5, 2.8, 4.2, 1.6, iceRidge),
    ridge(-14.0, 6.5, 2.4, 3.6, 1.1, iceShade),
    ridge(14.5, -5.0, 3.2, 4.6, 1.7, iceRidge),
    ridge(13.5, 6.0, 2.6, 3.4, 1.2, iceRidge),
    ridge(-10.5, -10.2, 3.2, 1.8, 1.4, iceBright),
    ridge(11.0, -10.5, 2.8, 2.0, 1.3, iceShade),
  ],
  // Eli's wooden riverboat, nosed against the south-west ice edge with its outboard tilted up.
  boat: [
    { box: { x: BOAT_AT.x, z: BOAT_AT.z, w: 4.8, d: 1.7 }, h: 0.65, color: hull, solid: true },
    { box: { x: BOAT_AT.x - 0.8, z: BOAT_AT.z, w: 0.35, d: 1.5 }, h: 0.12, y: 0.52, color: '#4c3826' },
    { box: { x: BOAT_AT.x + 0.7, z: BOAT_AT.z, w: 0.35, d: 1.5 }, h: 0.12, y: 0.52, color: '#4c3826' },
    { box: { x: BOAT_AT.x - 2.45, z: BOAT_AT.z, w: 0.4, d: 0.45 }, h: 0.75, y: 0.25, color: '#383b3e', solid: true },
  ],
  // Dynamite crate, stacked charges, brass blasting cap, and safety fuse wedged under the big slab.
  charges: [
    { box: { x: CHARGES_AT.x, z: CHARGES_AT.z, w: 0.7, d: 0.48 }, h: 0.4, y: 0.28, color: crate },
    { box: { x: CHARGES_AT.x + 0.12, z: CHARGES_AT.z + 0.32, w: 0.34, d: 0.22 }, h: 0.18, y: 0.28, color: charge },
    { box: { x: CHARGES_AT.x + 0.28, z: CHARGES_AT.z + 0.36, w: 0.08, d: 0.08 }, h: 0.06, y: 0.46, color: brass, shape: 'cylinder' },
    // Safety fuse trailing out onto the ice pan toward Wade.
    { box: { x: CHARGES_AT.x + 0.55, z: CHARGES_AT.z + 0.65, w: 0.06, d: 0.75 }, h: 0.04, y: 0.29, color: fuse },
    // Burning fuse tip and smoke wisp while the fuse is lit.
    { box: { x: CHARGES_AT.x + 0.55, z: CHARGES_AT.z + 1.0, w: 0.14, d: 0.14 }, h: 0.14, y: 0.34, color: '#ff9a42', glow: true, while: 'fuseLit' },
    { box: { x: CHARGES_AT.x + 0.55, z: CHARGES_AT.z + 1.0, w: 0.18, d: 0.18 }, h: 0.9, y: 0.5, color: '#9ea6aa', shape: 'cylinder', while: 'fuseLit' },
  ],
  // Steep frozen mud cutbank along the north edge of the river, topped with spring snow patches and black spruce.
  cutbank: [
    { box: { x: 0, z: -14.2, w: W, d: 3.4 }, h: 4.8, color: mud, solid: true, occludes: true },
    { box: { x: -4, z: -12.6, w: 18, d: 1.0 }, h: 2.2, color: mudLight, solid: true },
    { box: { x: 10, z: -12.7, w: 14, d: 1.1 }, h: 2.5, color: mudLight, solid: true },
    { box: { x: 0, z: -14.8, w: W, d: 2.0 }, h: 0.35, y: 4.8, color: '#cfd5d8' },
    // Spruce along the bluff rim.
    ...[-17, -11, -5, 2, 9, 15].map(
      (x, i): Prop => ({
        box: { x, z: -15.4, w: 2.6, d: 2.6 },
        h: 5.2 + (i % 3) * 1.1,
        y: 4.8,
        color: spruce,
        shape: 'cone',
      }),
    ),
  ],
}

export const props: readonly Prop[] = [...edges, ...Object.values(pieces).flat()]

const eliLook = { coat: '#4a4f3a', skin: '#a8754f', hair: '#1e1a17', height: 1.76 } as const
const majorLook = { coat: '#46513a', skin: '#d8ae8c', hair: '#8c8a84', height: 1.84 } as const

const atBoat = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'arrival' || stage === 'chase')
}
const onJam = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'chaseJump' || stage === 'chaseLogs' || stage === 'struggle' || stage === 'struggleDone' || stage === 'defuse' || stage === 'defuseDone')
}
const majorStanding = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'chaseJump' || stage === 'chaseLogs' || stage === 'struggle')
}
const majorSeated = (s: State): boolean => {
  const stage = iceJamStage(s)
  return stopped(s) && (stage === 'struggleDone' || stage === 'defuse' || stage === 'defuseDone' || stage === 'aftermath')
}

export const figures: readonly Figure[] = [
  { id: 'eli_boat', ...eliLook, at: ELI_BOAT, facing: Math.PI, activity: 'stand', when: atBoat },
  { id: 'eli_jam', ...eliLook, at: ELI_JAM, facing: Math.PI, activity: 'stand', when: onJam },
  { id: 'eli_aftermath', ...eliLook, at: ELI_OVER, facing: 1.0, activity: 'stand', when: (s) => stopped(s) && iceJamStage(s) === 'aftermath' },
  { id: 'major_start', ...majorLook, at: MAJOR_START, facing: Math.PI, activity: 'stand', when: atBoat },
  { id: 'major_bank', ...majorLook, at: MAJOR_BANK, facing: 0, activity: 'stand', when: majorStanding },
  { id: 'major_seated', ...majorLook, at: MAJOR_BANK, facing: 0, activity: 'sit', when: majorSeated },
]

export const iceJam: Space = {
  id: 'iceJam',
  act: 'Act 4: Breakup',
  scenes: ICE_JAM_SCENES,
  name: 'The Ice Jam',
  interior: false,
  size: { w: W, d: D },
  ground: '#4f5b58',
  spawn: SPAWN,
  spawnFacing: SPAWN_FACING,
  props,
  figures,
  // `lead` before `logs` so the smoke plan's first-choice walk approaches the jump crossing first.
  spots: [JAM_SPOT, BLUFF_SPOT, LEAD_SPOT, LOGS_SPOT, CUTBANK_SPOT, MAJOR_SPOT, SATCHEL_SPOT, CHARGES_SPOT, AFTERMATH_SPOT],
}
