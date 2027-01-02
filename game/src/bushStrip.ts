import type { State } from '../../text-game/src/types.ts'
import { menu, offers, place } from '../../text-game/src/story.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { bushSkiPlane, placeProps } from './heroVehicles.ts'
import type { Shot } from './render.ts'
import type { Interactable, Vec } from './world.ts'
import { add, angleTo, vec } from './world.ts'

// Curly's November, a2_curly to a2_flight (#131, #182, #183), as its first pass plays it: three gray-box Act 2 spaces.
//
// - The bush strip (place `bushStrip`, a2_curly): planes coming off floats onto skis. Curly lashes a tarp over a wing
//   with yellow braided line off the coil on his bench and ties it off at the tie-down post. Wade can stand and watch
//   him work, which holds the camera on Curly's hands at the post: the bowline, backward, the tail outside the loop.
//   Nothing in the UI names the knot, and watching sends nothing: the story grants the evidence on either answer to
//   Curly's invitation, as the text does. Talking to Curly opens the scene's own menu.
// - The Silver Pan in Act 2 (place `silverPan`): the steak (a2_steak), Curly's roll of twenties out on the table, and on
//   the confront path the steak-night confrontation (a2_confront, a2_confront_knot). Sitting down with Curly opens the
//   scene's menu.
// - Outside the base hangar (place `baseHangar`, a2_jake): Jake, six foot seven, in the door he has to duck under.
//   Hearing him out opens decision 3: the scene's three notes and nothing else, no way to step back from it and no
//   clock, as decision 1 at the jail is asked.
//
// The game sends the scenes' notes and reads their menus; nothing here decides what a choice does. Local x east, z
// south, as every space.

export type StripSpace = 'strip' | 'steak' | 'hangar'

// --- The bush strip ---

const STRIP_W = 34
const STRIP_D = 22

export const STRIP_SPAWN = vec(-12, 7)
export const STRIP_FACING = Math.PI / 2

// Curly's plane, on skis now, nose east; its port wing reaches south over the bench, the tarp lashed over it.
const PLANE_AT = vec(2, -2)
const WING_Y = 2.3
const WING_TIP = vec(PLANE_AT.x - 0.3, PLANE_AT.z + 5.4)

// The tie-down post under the port wingtip, where Curly ties the tarp's line off, and the bench with the coil.
export const POST_AT = vec(WING_TIP.x, WING_TIP.z + 0.4)
const POST_H = 0.9
export const BENCH_AT = vec(POST_AT.x - 3.2, POST_AT.z + 1.2)

// Curly stands at the post, facing it from the west, the bench at his back.
export const CURLY_AT = vec(POST_AT.x - 0.75, POST_AT.z)

// The line: a bowline round the post, its loop at the post's top, the nip on the loop's west side where the standing
// part comes down from the tarp, and the tail leaving the nip away from the loop, outside it.
const LINE_Y = POST_H - 0.12
const LOOP_R = 0.13
const NIP = vec(POST_AT.x - LOOP_R, POST_AT.z)
const TAIL_END = add(NIP, vec(-0.17, 0.14))
const braid = '#d9b52a'
const BEAD = 0.035
const STEP = 0.026

const bead = (p: Vec, y = LINE_Y): Prop => ({ box: { x: p.x, z: p.z, w: BEAD, d: BEAD }, h: BEAD * 0.8, y, color: braid })

const strand = (a: Vec, b: Vec): readonly Vec[] => {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / STEP))
  return Array.from({ length: n + 1 }, (_, i) => vec(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n))
}

const LOOP_BEADS = Math.ceil((2 * Math.PI * LOOP_R) / STEP)

export const loop: readonly Vec[] = Array.from({ length: LOOP_BEADS }, (_, i) => {
  const a = (2 * Math.PI * i) / LOOP_BEADS
  return add(POST_AT, vec(LOOP_R * Math.cos(a), LOOP_R * Math.sin(a)))
})

export const tail: readonly Vec[] = strand(NIP, TAIL_END)

// The standing part, from the tarp's grommet at the wingtip down to the nip, in beads that climb as they go.
const RISE = 12
const standing: readonly Prop[] = Array.from({ length: RISE + 1 }, (_, i) => {
  const k = i / RISE
  return bead(vec(NIP.x + (WING_TIP.x - NIP.x) * k, NIP.z + (WING_TIP.z - NIP.z) * k), LINE_Y + (WING_Y - LINE_Y) * k)
})

export const lineProps: readonly Prop[] = [
  ...standing,
  { box: { x: NIP.x, z: NIP.z, w: 0.07, d: 0.09 }, h: 0.05, y: LINE_Y - 0.01, color: braid },
  ...loop.map((p) => bead(p)),
  ...tail.map((p) => bead(p)),
]

const snow = '#e4e7ea'
const hull = '#d8d1bc'
const band = '#96493d'
const tarp = '#4f5a3c'
const wood = '#6b5038'

// A high-wing 1960s bush plane in its own frame, at `at` with its nose east: on skis, or with its floats off on blocks beside it.
const plane = (at: Vec, gear: 'skis' | 'blocks', color: string): readonly Prop[] =>
  placeProps(
    bushSkiPlane({
      hullColor: color,
      bandColor: band,
      cabinFloor: 0.7,
      wingSpan: 11,
      wingZ: 0.4,
      wingY: WING_Y,
      fuselageSolid: { w: 1.2, d: 5.0, h: 1.3, y: 0.7 },
      gear,
      skiY: 0,
      skiTrackHalf: 0.9,
      skiZ: 0.6,
      blockWoodColor: wood,
    }),
    at,
    'east',
  )

const stripProps: readonly Prop[] = [
  // The strip itself, packed snow, the treeline beyond it, the hangar shed on the north side.
  { box: { x: 0, z: -9, w: STRIP_W, d: 3 }, h: 6, color: '#2e3b2c', solid: true, occludes: true },
  { box: { x: -8, z: -6.5, w: 7, d: 2.5 }, h: 4.2, color: '#6e655a', solid: true, occludes: true },
  ...plane(PLANE_AT, 'skis', hull),
  // The tarp over the port wing, hanging a little over the leading and trailing edges.
  { box: { x: PLANE_AT.x + 0.4, z: PLANE_AT.z + 3.0, w: 1.9, d: 5.0 }, h: 0.06, y: WING_Y + 0.14, color: tarp },
  { box: { x: PLANE_AT.x + 1.32, z: PLANE_AT.z + 3.0, w: 0.04, d: 5.0 }, h: 0.35, y: WING_Y - 0.2, color: tarp },
  // The second plane, its floats off and on the snow beside it, waiting on its skis.
  ...plane(vec(11, 3), 'blocks', '#c2c6b4'),
  // The tie-down post, and the bench with the coil of yellow line on it.
  { box: { x: POST_AT.x, z: POST_AT.z, w: 0.14, d: 0.14 }, h: POST_H, color: wood, solid: true },
  { box: { x: BENCH_AT.x, z: BENCH_AT.z, w: 1.8, d: 0.6 }, h: 0.85, color: wood, solid: true },
  { box: { x: BENCH_AT.x + 0.4, z: BENCH_AT.z, w: 0.36, d: 0.36 }, h: 0.12, y: 0.85, color: braid, shape: 'cylinder' },
  ...lineProps,
]

const curly: Figure = { id: 'curly', cast: 'curly', at: CURLY_AT, facing: Math.PI / 2, height: 1.75, activity: 'stand' }

// Talking to Curly opens the setup cutscene; watching him is only a look.
export const CURLY_SPOT: Interactable = { id: 'curly', x: CURLY_AT.x, z: CURLY_AT.z, r: 2.2, prompt: 'Talk to Curly' }
export const WATCH_SPOT: Interactable = { id: 'watch', x: BENCH_AT.x, z: BENCH_AT.z, r: 1.8, prompt: 'Watch him work' }
export const STEAK_SPOT: Interactable = { id: 'acceptSteak', x: 0.6, z: 3.4, r: 2.0, note: 'steak' }
export const EXCUSE_SPOT: Interactable = { id: 'makeExcuse', x: -3.2, z: 4.4, r: 2.0, note: 'excuse' }

export const strip: Space = {
  id: 'strip',
  act: 'Act 2: Freeze-up',
  place: 'bushStrip',
  name: 'The bush strip',
  interior: false,
  size: { w: STRIP_W, d: STRIP_D },
  ground: snow,
  spawn: STRIP_SPAWN,
  spawnFacing: STRIP_FACING,
  props: stripProps,
  figures: [curly],
  // Curly first: a player who walks to the first thing to use talks to him.
  spots: [CURLY_SPOT, WATCH_SPOT, STEAK_SPOT, EXCUSE_SPOT],
}

// The camera on Curly's hands at the post, from beside the bench: the loop round the post's top, the nip, the tail.
export const TIE_SHOT: Shot = { eye: [POST_AT.x - 1.0, LINE_Y + 0.75, POST_AT.z + 0.9], at: [POST_AT.x - 0.05, LINE_Y, POST_AT.z] }

export type TieLook = 'tie'

export const tieShot = (look: string | undefined, space: string): Shot | undefined => (look === 'tie' && space === 'strip' ? TIE_SHOT : undefined)

// --- The Silver Pan, Act 2 ---

const PAN_W = 12
const PAN_D = 10

// In from the door, facing Curly's booth.
export const PAN_SPAWN = vec(0, 2.9)
export const BOOTH_AT = vec(3.2, 0.4)
export const PAN_FACING = angleTo(PAN_SPAWN, BOOTH_AT)
const CURLY_SEAT = vec(BOOTH_AT.x, BOOTH_AT.z - 0.7)
export const ROLL_AT = vec(BOOTH_AT.x - 0.25, BOOTH_AT.z - 0.15)

const WOOD_FLOOR_TEX = 'textures/wood-floor-albedo.webp'
const PLANK_WALL_TEX = 'textures/plank-siding-albedo.webp'
const RIVERBOAT_TEX = 'textures/silver-pan-riverboat.webp'
const DREDGE_TEX = 'textures/silver-pan-dredge.webp'

const oxblood = '#6b2322'
const oxbloodStitch = '#4c1918'
const creamCloth = '#ebe4d4'
const steakBrass = '#b8913e'
const steakTimber = '#5a3b26'
const warmGlow = '#ffbe70'

const panWall = (x: number, z: number, w: number, d: number): Prop => ({
  box: { x, z, w, d },
  h: 3,
  color: '#7a5a3f',
  texture: PLANK_WALL_TEX,
  tile: [Math.max(1, Math.max(w, d) / 2.8), 1.5],
  roughness: 0.85,
  solid: true,
  occludes: true,
})

const steakWainscot = (x: number, z: number, w: number, d: number): readonly Prop[] => {
  const span = Math.max(w, d)
  return [
    {
      box: { x, z, w, d },
      h: 1.2,
      color: '#7c5a40',
      texture: PLANK_WALL_TEX,
      tile: [Math.max(1, span / 2.4), 1],
      roughness: 0.85,
    },
    {
      box: { x, z, w: w + (w < d ? 0.03 : 0), d: d + (d < w ? 0.03 : 0) },
      h: 0.06,
      y: 1.2,
      color: '#4a311e',
      roughness: 0.72,
    },
  ]
}

const tableLamp = (x: number, z: number, y: number, intensity: number, range: number): readonly Prop[] => [
  { box: { x, z, w: 0.14, d: 0.14 }, h: 0.04, y, color: steakBrass, shape: 'cylinder', metalness: 0.65, roughness: 0.38 },
  { box: { x, z, w: 0.04, d: 0.04 }, h: 0.2, y: y + 0.04, color: steakBrass, shape: 'cylinder', metalness: 0.65, roughness: 0.38 },
  {
    box: { x, z, w: 0.24, d: 0.24 },
    h: 0.14,
    y: y + 0.21,
    color: '#ebd09a',
    shape: 'cone',
    glow: true,
    roughness: 0.62,
    light: { color: warmGlow, intensity, range, offsetY: 0.08 },
  },
]

const wallSconce = (x: number, z: number, y: number): readonly Prop[] => [
  { box: { x, z, w: 0.04, d: 0.14 }, h: 0.22, y: y - 0.05, color: steakBrass, metalness: 0.65, roughness: 0.38 },
  { box: { x: x - 0.07, z, w: 0.12, d: 0.04 }, h: 0.04, y: y + 0.02, color: steakBrass, metalness: 0.65, roughness: 0.38 },
  {
    box: { x: x - 0.11, z, w: 0.14, d: 0.14 },
    h: 0.16,
    y: y + 0.06,
    color: '#ffd898',
    shape: 'cylinder',
    glow: true,
    roughness: 0.45,
    light: { color: warmGlow, intensity: 0.78, range: 4.4, offsetY: 0.05 },
  },
]

const framedPrint = (x: number, z: number, y: number, w: number, h: number, texture: string): readonly Prop[] => [
  { box: { x, z, w: 0.04, d: w + 0.1 }, h: h + 0.1, y: y - 0.05, color: '#3b2618', roughness: 0.74 },
  { box: { x: x - 0.02, z, w: 0.02, d: w }, h, y, color: '#e6dfd0', texture, roughness: 0.62 },
]

const placeSetting = (x: number, z: number, y: number): readonly Prop[] => [
  // Dinner plate, silverware, and water/whiskey glass.
  { box: { x, z, w: 0.3, d: 0.3 }, h: 0.022, y, color: '#ede9de', shape: 'cylinder', roughness: 0.42 },
  { box: { x: x - 0.2, z, w: 0.025, d: 0.18 }, h: 0.01, y, color: '#cfd3d0', metalness: 0.6, roughness: 0.36 },
  { box: { x: x + 0.2, z, w: 0.025, d: 0.18 }, h: 0.01, y, color: '#cfd3d0', metalness: 0.6, roughness: 0.36 },
  { box: { x: x + 0.18, z: z + (z < BOOTH_AT.z ? 0.14 : -0.14), w: 0.075, d: 0.075 }, h: 0.11, y, color: '#dce4e8', shape: 'cylinder', opacity: 0.44, roughness: 0.35 },
  { box: { x: x + 0.18, z: z + (z < BOOTH_AT.z ? 0.14 : -0.14), w: 0.06, d: 0.06 }, h: 0.055, y: y + 0.01, color: '#9c6428', shape: 'cylinder', roughness: 0.4 },
]

export const steakPieces: Readonly<Record<string, readonly Prop[]>> = {
  walls: [
    panWall(0, -PAN_D / 2, PAN_W, 0.3),
    panWall(-PAN_W / 4 - 0.4, PAN_D / 2, PAN_W / 2 - 0.8, 0.3),
    panWall(PAN_W / 4 + 0.4, PAN_D / 2, PAN_W / 2 - 0.8, 0.3),
    panWall(-PAN_W / 2, 0, 0.3, PAN_D),
    panWall(PAN_W / 2, 0, 0.3, PAN_D),
  ],
  // PBR dark wood plank floor layered cleanly above the shared Silver Pan floor without Z-fighting.
  floor: [
    {
      box: { x: 0, z: 0, w: PAN_W - 0.3, d: PAN_D - 0.3 },
      h: 0.02,
      y: 0.004,
      color: '#886a52',
      texture: WOOD_FLOOR_TEX,
      tile: [5, 4],
      roughness: 0.78,
      flat: true,
    },
  ],
  // Warm timber wainscot wall paneling along all four perimeter walls.
  wainscoting: [
    ...steakWainscot(0, -PAN_D / 2 + 0.21, PAN_W - 0.44, 0.04),
    ...steakWainscot(-PAN_W / 2 + 0.21, 0, 0.04, PAN_D - 0.44),
    ...steakWainscot(PAN_W / 2 - 0.21, 0, 0.04, PAN_D - 0.44),
    ...steakWainscot(-3.4, PAN_D / 2 - 0.21, 4.7, 0.04),
    ...steakWainscot(3.4, PAN_D / 2 - 0.21, 4.7, 0.04),
  ],
  // Curly's booth: timber pedestal table with crisp cream tablecloth, stitched oxblood benches, glassware & plates.
  booth: [
    { box: { x: BOOTH_AT.x, z: BOOTH_AT.z, w: 1.4, d: 0.9 }, h: 0.76, color: steakTimber, roughness: 0.68, solid: true },
    // Crisp cream tablecloth and draped skirt aprons.
    { box: { x: BOOTH_AT.x, z: BOOTH_AT.z, w: 1.44, d: 0.94 }, h: 0.024, y: 0.76, color: creamCloth, roughness: 0.86 },
    { box: { x: BOOTH_AT.x, z: BOOTH_AT.z - 0.46, w: 1.44, d: 0.03 }, h: 0.2, y: 0.56, color: creamCloth, roughness: 0.86 },
    { box: { x: BOOTH_AT.x, z: BOOTH_AT.z + 0.46, w: 1.44, d: 0.03 }, h: 0.2, y: 0.56, color: creamCloth, roughness: 0.86 },
    { box: { x: BOOTH_AT.x - 0.71, z: BOOTH_AT.z, w: 0.03, d: 0.94 }, h: 0.2, y: 0.56, color: creamCloth, roughness: 0.86 },
    { box: { x: BOOTH_AT.x + 0.71, z: BOOTH_AT.z, w: 0.03, d: 0.94 }, h: 0.2, y: 0.56, color: creamCloth, roughness: 0.86 },
    // North & south booth benches: solid timber plinths, stitched oxblood cushions, and backrests kept <= 1.02m for clear camera sightlines.
    ...[-0.85, 0.85].flatMap((dz): readonly Prop[] => {
      const bz = BOOTH_AT.z + dz
      const backZ = bz + (dz < 0 ? -0.22 : 0.22)
      return [
        { box: { x: BOOTH_AT.x, z: bz, w: 1.6, d: 0.5 }, h: 0.36, color: '#3f281b', roughness: 0.74, solid: true },
        { box: { x: BOOTH_AT.x, z: bz, w: 1.58, d: 0.48 }, h: 0.11, y: 0.36, color: oxblood, roughness: 0.56 },
        { box: { x: BOOTH_AT.x, z: backZ, w: 1.58, d: 0.1 }, h: 0.56, y: 0.44, color: oxblood, roughness: 0.58 },
        // Stitched upholstery channels along the backrest.
        ...[-0.45, 0, 0.45].map((sx): Prop => ({
          box: { x: BOOTH_AT.x + sx, z: backZ + (dz < 0 ? 0.045 : -0.045), w: 0.03, d: 0.02 },
          h: 0.52,
          y: 0.46,
          color: oxbloodStitch,
          roughness: 0.65,
        })),
        { box: { x: BOOTH_AT.x, z: backZ, w: 1.62, d: 0.12 }, h: 0.04, y: 1.0, color: '#4a3020', roughness: 0.7 },
      ]
    }),
    // Dressing on the southeast corner booth (4.9, 3.6) so both dining booths match.
    { box: { x: 4.9, z: 3.6, w: 0.94, d: 0.84 }, h: 0.024, y: 0.752, color: creamCloth, roughness: 0.86 },
    { box: { x: 4.9, z: 4.45, w: 1.38, d: 0.48 }, h: 0.08, y: 0.45, color: oxblood, roughness: 0.56 },
    { box: { x: 4.9, z: 2.75, w: 1.38, d: 0.48 }, h: 0.08, y: 0.45, color: oxblood, roughness: 0.56 },
  ],
  // Dinnerware, glassware, and Curly's roll of twenties on the tablecloth.
  tableware: [
    ...placeSetting(BOOTH_AT.x + 0.18, BOOTH_AT.z - 0.22, 0.784),
    ...placeSetting(BOOTH_AT.x + 0.18, BOOTH_AT.z + 0.22, 0.784),
    // Curly's roll of twenties, out on the table while he pays for the steak.
    { box: { x: ROLL_AT.x, z: ROLL_AT.z, w: 0.08, d: 0.08 }, h: 0.07, y: 0.784, color: '#7f9a6c', roughness: 0.78, shape: 'cylinder' },
    // Glassware & plates on the southeast booth table.
    { box: { x: 4.75, z: 3.38, w: 0.26, d: 0.26 }, h: 0.02, y: 0.776, color: '#ede9de', shape: 'cylinder', roughness: 0.42 },
    { box: { x: 4.75, z: 3.82, w: 0.26, d: 0.26 }, h: 0.02, y: 0.776, color: '#ede9de', shape: 'cylinder', roughness: 0.42 },
    { box: { x: 4.98, z: 3.45, w: 0.07, d: 0.07 }, h: 0.1, y: 0.776, color: '#dce4e8', shape: 'cylinder', opacity: 0.44, roughness: 0.35 },
  ],
  // Warm low-key brass table lamps (on the east edge of Curly's booth, clear of cutscene sightlines) and brass wall sconces.
  lamps: [
    ...tableLamp(BOOTH_AT.x + 0.54, BOOTH_AT.z, 0.784, 0.95, 4.2),
    ...tableLamp(5.2, 3.6, 0.776, 0.72, 3.6),
    ...wallSconce(PAN_W / 2 - 0.21, -2.15, 1.75),
    ...wallSconce(PAN_W / 2 - 0.21, 1.45, 1.75),
  ],
  // Framed Fairbanks riverboat and dredge wall prints on the east wall behind the booths.
  wallPrints: [
    ...framedPrint(PAN_W / 2 - 0.22, 0.4, 1.52, 0.72, 0.52, RIVERBOAT_TEX),
    ...framedPrint(PAN_W / 2 - 0.22, -2.65, 1.52, 0.72, 0.52, DREDGE_TEX),
  ],
  // Freestanding wooden coat rack near the south entrance, clear of the doorway and walking lanes.
  coatRack: [
    { box: { x: -1.25, z: 4.25, w: 0.46, d: 0.08 }, h: 0.06, color: '#4a311e', roughness: 0.74 },
    { box: { x: -1.25, z: 4.25, w: 0.08, d: 0.46 }, h: 0.06, color: '#4a311e', roughness: 0.74 },
    { box: { x: -1.25, z: 4.25, w: 0.09, d: 0.09 }, h: 1.78, color: '#4a311e', shape: 'cylinder', roughness: 0.72 },
    { box: { x: -1.25, z: 4.25, w: 0.34, d: 0.04 }, h: 0.04, y: 1.64, color: steakBrass, metalness: 0.6, roughness: 0.38 },
    { box: { x: -1.25, z: 4.25, w: 0.04, d: 0.34 }, h: 0.04, y: 1.64, color: steakBrass, metalness: 0.6, roughness: 0.38 },
    { box: { x: -1.16, z: 4.25, w: 0.28, d: 0.34 }, h: 0.78, y: 0.88, color: '#4d5642', roughness: 0.88 },
    { box: { x: -1.36, z: 4.25, w: 0.24, d: 0.3 }, h: 0.72, y: 0.92, color: '#5c3b2c', roughness: 0.88 },
  ],
}

const panProps: readonly Prop[] = Object.values(steakPieces).flat()

// Steak night is the one Wade asks for, on the confront path (curlyPlan, set at decision 3); the steak Curly pays for
// comes before it, when nothing is planned. The roll of twenties is out only at the steak he pays for.
const steakNight = (s: State): boolean => place(s) === 'silverPan' && s.curlyPlan === 'confront'

export const rollOut = (s: State): boolean => place(s) === 'silverPan' && s.curlyPlan === undefined

// Leaned on, Curly has gone: steak night's menu no longer offers letting it drop.
export const leftEarly = (s: State): boolean => steakNight(s) && !offers(s, 'letDrop')

const panFigures: readonly Figure[] = [
  { id: 'hank', cast: 'hank', at: vec(-1.5, -4.0), facing: 0, height: 1.8, activity: 'stand' },
  // Curly is at the booth until Wade leans on him about the knot, and he leaves before his steak comes.
  { id: 'curly', cast: 'curly', at: CURLY_SEAT, facing: 0, height: 1.75, activity: 'sit', when: (s) => !leftEarly(s) },
]

export const BOOTH_SPOT: Interactable = { id: 'booth', x: BOOTH_AT.x, z: BOOTH_AT.z, r: 2.0, prompt: 'Sit down with Curly' }
export const LEAN_SPOT: Interactable = { id: 'leanOnCurly', x: 2.6, z: 0.4, r: 2.0, note: 'leanOnHim' }
export const DROP_SPOT: Interactable = { id: 'letItDrop', x: 0.6, z: 1.8, r: 2.0, note: 'letDrop' }

export const steak: Space = {
  id: 'steak',
  act: 'Act 2: Freeze-up',
  place: 'silverPan',
  name: 'The Silver Pan',
  interior: true,
  size: { w: PAN_W, d: PAN_D },
  ground: '#5a3d2b',
  spawn: PAN_SPAWN,
  spawnFacing: PAN_FACING,
  props: panProps,
  figures: panFigures,
  spots: [BOOTH_SPOT, LEAN_SPOT, DROP_SPOT],
}


// --- Outside the base hangar ---

const HANGAR_W = 24
const HANGAR_D = 16

export const HANGAR_SPAWN = vec(0, 5)
// The hangar's personnel door, in its south wall, lower than Jake is tall.
export const DOOR_AT = vec(0, -3)
export const DOOR_H = 1.95
export const JAKE_HEIGHT = 2.01
const JAKE_AT = vec(DOOR_AT.x + 0.2, DOOR_AT.z + 0.7)

const HANGAR_TEX = 'textures/corrugated-hangar-metal-albedo.webp'

const hangarWall = (x: number, z: number, w: number, d: number, h: number, y?: number, color = '#aeb5aa', solid = true): Prop => ({
  box: { x, z, w, d },
  h,
  ...(y === undefined ? (solid ? { occludes: true } : {}) : { y }),
  color,
  roughness: 0.62,
  metalness: 0.35,
  texture: HANGAR_TEX,
  tile: [Math.max(w, d) / 3, h / 2.5],
  ...(y === undefined ? {} : { uvOffset: [0, (y / 2.5) % 1] }),
  ...(solid ? { solid: true } : {}),
})

const hangarProps: readonly Prop[] = [
  // The hangar's south wall either side of the door, the wall over it, the big doors shut beyond.
  hangarWall(-6.5, DOOR_AT.z - 0.15, 12, 0.3, 7),
  hangarWall(6.5, DOOR_AT.z - 0.15, 12, 0.3, 7),
  hangarWall(0, DOOR_AT.z - 0.15, 1.0, 0.3, 7 - DOOR_H, DOOR_H),
  { box: { x: 0, z: DOOR_AT.z - 0.4, w: 1.0, d: 0.2 }, h: DOOR_H, color: '#2d302c', solid: true, occludes: true },
  hangarWall(7, DOOR_AT.z + 0.05, 8, 0.12, 5.5, undefined, '#949b92', false),
  // A drum of oil and a tool cart by the door, the plowed snow along the apron.
  { box: { x: -1.6, z: DOOR_AT.z + 0.6, w: 0.6, d: 0.6 }, h: 0.9, color: '#40522f', solid: true, shape: 'cylinder' },
  { box: { x: 1.8, z: DOOR_AT.z + 0.7, w: 1.0, d: 0.6 }, h: 0.9, color: '#8a2e22', solid: true },
  { box: { x: 0, z: HANGAR_D / 2 - 1, w: HANGAR_W, d: 1.2 }, h: 0.8, color: snow, solid: true },
]

// How Jake looks, here and at the wreck in Act 3 (engineOut.ts).
export const jakeLook = { cast: 'jake' } as const

const jake: Figure = { ...jakeLook, id: 'jake', at: JAKE_AT, facing: 0, height: JAKE_HEIGHT, activity: 'stand' }

export const JAKE_SPOT: Interactable = { id: 'jake', x: JAKE_AT.x, z: JAKE_AT.z, r: 2.0, prompt: 'Hear Jake out' }
// Decision 3 (Rule 3): distinct, untimed, deliberate physical targets in the hangar yard.
export const WARN_SPOT: Interactable = { id: 'warnLucy', x: -2.6, z: 0.8, r: 1.8, note: 'warn' }
export const CONFRONT_SPOT: Interactable = { id: 'confrontCurly', x: 0.2, z: 2.2, r: 1.8, note: 'confront' }
export const IGNORE_SPOT: Interactable = { id: 'ignoreJake', x: 3.0, z: 0.8, r: 1.8, note: 'ignore' }

export const hangar: Space = {
  id: 'hangar',
  act: 'Act 2: Freeze-up',
  place: 'baseHangar',
  name: 'The base hangar',
  interior: false,
  size: { w: HANGAR_W, d: HANGAR_D },
  ground: snow,
  spawn: HANGAR_SPAWN,
  props: hangarProps,
  figures: [jake],
  spots: [JAKE_SPOT, WARN_SPOT, CONFRONT_SPOT, IGNORE_SPOT],
}

export const stripSpaces: Readonly<Record<StripSpace, Space>> = { strip, steak, hangar }

export const isStripSpace = (id: string): id is StripSpace => id in stripSpaces

// --- What the spots do ---

// Each space's spots are there to use while the story is at that space's place.
export const stripSpot = (s: State, space: StripSpace, id: string, staged?: string): boolean => {
  if (place(s) !== stripSpaces[space].place) return false
  if (space === 'strip') {
    if (staged === 'a2_curly_strip') return id === STEAK_SPOT.id || id === EXCUSE_SPOT.id || id === WATCH_SPOT.id
    return id === CURLY_SPOT.id || id === WATCH_SPOT.id
  }
  if (space === 'steak') {
    if (staged === 'a2_confront_booth') return (id === LEAN_SPOT.id && offers(s, 'leanOnHim')) || id === DROP_SPOT.id
    return id === BOOTH_SPOT.id
  }
  if (staged === 'a2_jake_hangar') return id === WARN_SPOT.id || id === CONFRONT_SPOT.id || id === IGNORE_SPOT.id
  return id === JAKE_SPOT.id
}

// What using a spot does: the scene's notes it offers, the button to step back (none, for decision 3), and the look
// the camera holds. Watching Curly offers no note and shows none of the scene's text: it is a look and nothing more.
export type Use = Readonly<{ notes: readonly string[]; back?: string; look?: TieLook; quiet?: true }>

const notesOf = (s: State): readonly string[] => menu(s).options.map((o) => o.note)

export const useSpot = (s: State, space: StripSpace, id: string): Use | undefined => {
  if (!stripSpot(s, space, id)) return undefined
  if (space === 'strip' && id === WATCH_SPOT.id) return { notes: [], back: 'Look away.', look: 'tie', quiet: true }
  // Decision 3 is Wade's to make, deliberately and with no clock: no way to walk off from it.
  if (space === 'hangar') return { notes: notesOf(s) }
  return { notes: notesOf(s), back: 'Step back.' }
}
