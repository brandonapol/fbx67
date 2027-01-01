import type { State } from '../../text-game/src/types.ts'
import type { CurlyEnd } from '../../text-game/src/story.ts'
import { CURLY_END_SCENE, curlyEnd, oneHanded } from '../../text-game/src/story.ts'
import type { Fight, Fighter, Intent, Room } from './combat.ts'
import { fighter, start, step } from './combat.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { OFFICER, OFFICER_LOOK } from './officerStop.ts'
import type { Interactable, Vec } from './world.ts'
import { length, vec } from './world.ts'

// Curly's end at the hunting cabin up the Chena Hot Springs road (a3_curly, #224): a broken-into log cabin in deep
// winter snow, with the stolen left-handed hunting bow, staged in three variants read purely from the story's
// `curlyEnd(state)` query (Decision 3):
//
// - `warn`: Officer Peter waiting, Curly shaking on the porch; nobody gets hurt.
// - `confront`: a fight to the cruiser on #175's combat core, one-handed (#143, `oneHanded(state)`).
// - `ignore`: found dead days later, staged with restraint (a quiet canvas shroud on the porch, no gore), with
//   Officer Peter and Barnette already calling it a hunting accident.
//
// Nothing here copies scene text or re-implements a gate: once the cabin beat concludes, the scene's own menu opens
// and sends `a3_curly`'s `continue` note.

export const variantOf = (s: State): CurlyEnd => curlyEnd(s)

export const shrouded = (s: State): boolean => variantOf(s) === 'ignore'

const W = 28
const D = 24
const SNOW = '#e4e7ea'
const LOG = '#5b432e'
const LOG_WALL = '#d6c8b6'
const LOG_TEX = 'textures/log-cabin-timber-albedo.webp'
const ROOF = '#e8edf0'
const PORCH = '#5a432d'
const SPRUCE = '#24382c'
const TRUNK = '#3e2e22'
const BLACK = '#1d2026'
const WHITE = '#d8dadc'

export const SPAWN = vec(0, 4.5)
export const SPAWN_FACING = Math.PI

// The cruiser parked on the south clearing, nose east.
export const CRUISER_AT = vec(2.6, 7.2)

// The stolen left-handed hunting bow, present on the cabin porch in every variant.
export const BOW_AT = vec(-1.55, -2.0)

// Where each figure stands before any scuffle begins.
export const OFFICER_AT = vec(1.8, -0.4)
export const CURLY_AT = vec(-0.6, -1.6)
export const BARNETTE_AT = vec(-2.6, 3.4)

export const CABIN_SPOT: Interactable = {
  id: 'cabin',
  x: 0.4,
  z: -0.6,
  r: 2.2,
  prompt: 'Step up to the cabin',
}

export const cabinPrompt = (s: State): string => {
  const v = variantOf(s)
  if (v === 'confront') return 'Help the officer'
  if (v === 'ignore') return 'Look at the porch'
  return 'Step up to the cabin'
}

export const cabinSpot = (s: State, scuffle: Scuffle | undefined, id: string): boolean =>
  s.scene === CURLY_END_SCENE && scuffle === undefined && id === CABIN_SPOT.id

const tree = (x: number, z: number, h: number): readonly Prop[] => [
  { box: { x, z, w: 0.28, d: 0.28 }, h: 0.9, color: TRUNK, shape: 'cylinder', solid: true },
  { box: { x, z, w: h * 0.36, d: h * 0.36 }, h, y: 0.65, color: SPRUCE, shape: 'cone' },
]

const TREES: readonly (readonly [number, number, number])[] = [
  [-10.5, -8.5, 6.2],
  [-8.0, -10.0, 5.6],
  [-5.5, -9.8, 6.4],
  [5.8, -9.5, 6.0],
  [8.6, -8.8, 5.4],
  [10.8, -6.5, 6.5],
  [-11.2, -3.5, 5.8],
  [-10.6, 1.5, 6.1],
  [-9.8, 6.5, 5.5],
  [10.5, -1.2, 5.9],
  [10.2, 3.8, 6.2],
  [9.6, 8.2, 5.3],
]

const edges: readonly Prop[] = [
  { box: { x: 0, z: -D / 2 - 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: 0, z: D / 2 + 0.5, w: W + 2, d: 1 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: -W / 2 - 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', solid: true },
  { box: { x: W / 2 + 0.5, z: 0, w: 1, d: D + 2 }, h: 0.01, color: '#000000', solid: true },
]

const LOG_TILE_U = 2.4
const LOG_TILE_V = 1.5

const logWall = (x: number, z: number, w: number, d: number, h = 3.0, y?: number): Prop => ({
  box: { x, z, w, d },
  h,
  ...(y === undefined ? { occludes: true } : { y }),
  color: LOG_WALL,
  roughness: 0.88,
  texture: LOG_TEX,
  tile: [Math.max(w, d) / LOG_TILE_U, h / LOG_TILE_V],
  ...(y === undefined ? {} : { uvOffset: [0, (y / LOG_TILE_V) % 1] }),
  solid: true,
})

// The broken-into hunting cabin on the north side of the clearing.
const cabinProps: readonly Prop[] = [
  // North, west, east walls and the south wall split around the forced doorway.
  logWall(0, -8.7, 7.2, 0.3),
  logWall(-3.6, -6.0, 0.3, 5.4),
  logWall(3.6, -6.0, 0.3, 5.4),
  logWall(-2.15, -3.3, 2.9, 0.3),
  logWall(2.15, -3.3, 2.9, 0.3),
  // Lintel above the doorway and the forced-open door resting ajar inside.
  logWall(0, -3.3, 1.4, 0.3, 0.9, 2.1),
  { box: { x: -0.95, z: -3.85, w: 0.16, d: 0.95 }, h: 2.05, color: '#463322', solid: true },
  // Dark interior floor and frosted window east of the door.
  { box: { x: 0, z: -6.0, w: 6.9, d: 5.1 }, h: 0.05, color: '#332820', flat: true },
  { box: { x: 2.0, z: -3.14, w: 0.9, d: 0.08 }, h: 0.85, y: 1.2, color: '#a8bcc8' },
  // Snow-loaded roof and stove pipe.
  { box: { x: 0, z: -5.8, w: 7.8, d: 6.2 }, h: 0.35, y: 3.0, color: ROOF, occludes: true },
  { box: { x: 2.0, z: -6.8, w: 0.24, d: 0.24 }, h: 1.4, y: 3.3, color: '#30302e', shape: 'cylinder' },
  // Porch deck and corner posts.
  { box: { x: 0, z: -2.2, w: 4.6, d: 2.0 }, h: 0.14, color: PORCH, deck: true },
  { box: { x: -2.1, z: -1.35, w: 0.14, d: 0.14 }, h: 2.86, y: 0.14, color: LOG, solid: true },
  { box: { x: 2.1, z: -1.35, w: 0.14, d: 0.14 }, h: 2.86, y: 0.14, color: LOG, solid: true },
]

// The stolen left-handed hunting bow, still strung, propped against the west porch post in all three variants.
export const bowProps: readonly Prop[] = [
  // Riser and upper/lower recurve limbs.
  { box: { x: BOW_AT.x, z: BOW_AT.z, w: 0.06, d: 0.09 }, h: 0.48, y: 0.52, color: '#5a3c24' },
  { box: { x: BOW_AT.x, z: BOW_AT.z - 0.05, w: 0.05, d: 0.08 }, h: 0.48, y: 0.98, color: '#6b4a2e' },
  { box: { x: BOW_AT.x, z: BOW_AT.z - 0.05, w: 0.05, d: 0.08 }, h: 0.44, y: 0.14, color: '#6b4a2e' },
  // Left-handed arrow shelf offset on the right side of the riser, and the taut bowstring.
  { box: { x: BOW_AT.x + 0.04, z: BOW_AT.z, w: 0.04, d: 0.06 }, h: 0.05, y: 0.78, color: '#3b2616' },
  { box: { x: BOW_AT.x, z: BOW_AT.z - 0.16, w: 0.02, d: 0.02 }, h: 1.32, y: 0.16, color: '#d8d2c0' },
  // Quiver of arrows beside the bow.
  { box: { x: BOW_AT.x - 0.18, z: BOW_AT.z + 0.05, w: 0.12, d: 0.12 }, h: 0.62, y: 0.14, color: '#6c4e32', shape: 'cylinder' },
]

// Restrained death-variant staging (ignore): a still canvas tarp on the porch and the rifle laid flat beside it.
export const shroudProps: readonly Prop[] = [
  { box: { x: 0.2, z: -2.2, w: 1.65, d: 0.75 }, h: 0.32, y: 0.14, color: '#4f574e', while: 'shroud' },
  { box: { x: -0.7, z: -1.65, w: 0.95, d: 0.08 }, h: 0.08, y: 0.14, color: '#3a2d22', while: 'shroud' },
]

// Fairbanks PD cruiser parked on the south clearing.
const cruiserProps: readonly Prop[] = [
  { box: { x: CRUISER_AT.x, z: CRUISER_AT.z, w: 4.8, d: 1.8 }, h: 0.95, y: 0.2, color: BLACK, solid: true },
  { box: { x: CRUISER_AT.x - 0.2, z: CRUISER_AT.z, w: 1.6, d: 1.82 }, h: 0.6, y: 0.35, color: WHITE },
  { box: { x: CRUISER_AT.x - 0.3, z: CRUISER_AT.z, w: 2.4, d: 1.6 }, h: 0.5, y: 1.15, color: BLACK },
  { box: { x: CRUISER_AT.x - 0.3, z: CRUISER_AT.z, w: 0.22, d: 0.22 }, h: 0.2, y: 1.65, color: '#b3221c', shape: 'cylinder' },
  { box: { x: CRUISER_AT.x - 2.6, z: CRUISER_AT.z + 0.5, w: 0.22, d: 0.22 }, h: 0.22, y: 0.22, color: '#e4e8ea', shape: 'cylinder' },
]

export const cabinFigures: readonly Figure[] = [
  { id: OFFICER, ...OFFICER_LOOK, at: OFFICER_AT, facing: -Math.PI * 0.75, activity: 'stand' },
  { id: 'curly', cast: 'curly', at: CURLY_AT, facing: 0.35, height: 1.75, activity: 'stand', when: (s) => variantOf(s) !== 'ignore' },
  { id: 'barnette', cast: 'barnette', at: BARNETTE_AT, facing: Math.PI * 0.85, height: 1.82, activity: 'stand', when: (s) => variantOf(s) === 'ignore' },
]

export const huntingCabin: Omit<Space, 'id'> = {
  act: 'Act 3: Deep Winter',
  scenes: [CURLY_END_SCENE],
  name: 'The hunting cabin',
  interior: false,
  size: { w: W, d: D },
  ground: SNOW,
  spawn: SPAWN,
  props: [
    ...edges,
    ...cabinProps,
    ...bowProps,
    ...shroudProps,
    ...cruiserProps,
    ...TREES.flatMap(([x, z, h]) => tree(x, z, h)),
  ],
  figures: cabinFigures,
  spots: [CABIN_SPOT],
}

// --- Confront variant: fight to the cruiser on #175's combat core, one-handed (#143) ---

export const SCUFFLE_PLAYER = 'wade'
export const SCUFFLE_WARN_AT = 10
export const SCUFFLE_ENDS_AT = 14
export const SCUFFLE_OUT_TIME = 1.5

export type Scuffle = Readonly<{ fight: Fight; out?: number }>

export const scuffleRoom = (props: readonly Prop[]): Room => ({
  walls: props.filter((p) => p.solid).map((p) => p.box),
  counters: [],
  friction: 2.5,
  slips: true,
})

export const scuffleFighters = (): readonly Fighter[] => [
  fighter(SCUFFLE_PLAYER, 'us', vec(-0.4, 1.4), Math.PI),
  fighter(OFFICER, 'us', vec(1.5, 0.2), -Math.PI * 0.75, { target: 'curly', cool: 0.6 }),
  fighter('curly', 'them', vec(0, -0.8), 0, { target: SCUFFLE_PLAYER, cool: 0.8 }),
]

export const beginScuffle = (props: readonly Prop[]): Scuffle => ({
  fight: start({
    room: scuffleRoom(props),
    player: SCUFFLE_PLAYER,
    stand: OFFICER,
    fighters: scuffleFighters(),
    things: [],
    warnAt: SCUFFLE_WARN_AT,
    endsAt: SCUFFLE_ENDS_AT,
  }),
})

// Wade's right arm is in a sling from a3_arm onward (`oneHanded(state)`): he can move, shove / shoulder-charge, and
// get up if knocked down, while two-handed grab and use are ruled out.
export const oneHandedIntent = (s: State, intent: Intent): Intent =>
  oneHanded(s) ? { ...intent, grab: false, use: false } : intent

export const playScuffle = (sc: Scuffle, s: State, intent: Intent, dt: number): Scuffle => {
  if (sc.fight.over) return { ...sc, fight: { ...sc.fight, events: [] }, out: (sc.out ?? 0) + dt }
  return { ...sc, fight: step(sc.fight, oneHandedIntent(s, intent), dt) }
}

export const scuffleDone = (sc: Scuffle): boolean => (sc.out ?? 0) >= SCUFFLE_OUT_TIME

export const scuffleWade = (sc: Scuffle): Fighter => sc.fight.fighters.find((x) => x.id === SCUFFLE_PLAYER)!

export type Placed = Readonly<{ at: Vec; facing: number; speed: number; down: boolean; seated: boolean }>

export const scufflePlaced = (sc: Scuffle, id: string): Placed | undefined => {
  const x = sc.fight.fighters.find((y) => y.id === id)
  if (!x) return undefined
  return {
    at: x.pos,
    facing: x.facing,
    speed: length(x.vel),
    down: x.stance === 'down' || x.stance === 'rising',
    seated: x.stance === 'seated',
  }
}
