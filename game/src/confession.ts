import type { Place, SceneId, State } from '../../text-game/src/types.ts'
import { initialState } from '../../text-game/src/state.ts'
import { place } from '../../text-game/src/story.ts'
import { afterConfessionScenes, confessionScenes } from '../../text-game/src/scenes/act3.ts'
import type { Figure, Prop, Space } from './levels.ts'
import { pickup1967, placeVehicle } from './vehicles.ts'
import type { Interactable, Vec } from './world.ts'
import { angleTo, vec } from './world.ts'
import { FLOOR as EIELSON_FLOOR, eielson, spawnAt } from './eielson.ts'
import { yawOf } from './downtown.ts'
import { SPAWN as KITCHEN_DOOR, SPAWN_FACING as KITCHEN_FACING, TABLE_AT, kitchen, kitchenProps } from './kitchen.ts'

// Lucy's confession (design.md, "Lucy's Confession"; #148) and what comes of it. She stops Wade where his rash plan
// left him: on the street short of Tolliver's office, on the cabin road, or outside his house (`tollivers`, three sets
// far apart in one space); or, if he stayed out of it, across her own kitchen table (`winterKitchen`). Walking away
// ends in his room on the base (`barracks`), turning on her at the Troopers' (`post`). Each space plays the scenes it
// names and no other, so the rash plans' own scenes at the same places are left to their lead-ins.
//
// The player walks to one spot, the scene's own text and menu come up there, and the note goes. Which words Lucy says,
// whether she was let go included, is the story's: nothing here reads lucyHeat or decides what a choice does. The
// folder in her hands opens as a close-up (folder.ts). Local x east, z south.

export type ConfessionSpace = 'tollivers' | 'winterKitchen' | 'barracks' | 'post'

const WINTER = 'Act 3: Deep Winter'

const snow = '#dfe4e8'
const berm = '#eef1f3'
const night = '#1f2226'
const spruceGreen = '#22301f'
const buff = '#c9b27a'
const paper = '#efe9da'
const iron = '#343638'
const brass = '#b59244'
const trimDark = '#4a3624'

const GRANITE_TEX = 'textures/courthouse-granite-albedo.webp'
const PLANK_TEX = 'textures/plank-siding-albedo.webp'
const CONCRETE_TEX = 'textures/flood-concrete-albedo.webp'
const WOOD_TEX = 'textures/wood-floor-albedo.webp'
const TIMBER_TEX = 'textures/log-cabin-timber-albedo.webp'

type Entry = Readonly<{ at: Vec; facing: number; spot: Interactable }>

// The folder: a buff cover with the pages showing past its edge, its underside at height y.
const folderAt = (p: Vec, y: number): readonly Prop[] => [
  { box: { x: p.x, z: p.z, w: 0.32, d: 0.26 }, h: 0.02, y, color: buff, roughness: 0.88 },
  { box: { x: p.x + 0.02, z: p.z + 0.01, w: 0.29, d: 0.23 }, h: 0.012, y: y + 0.02, color: paper, roughness: 0.9 },
]

// --- Where the three plans were headed ---

const SET_D = 18
const SET_HALF = 7

const spruce = (x: number, z: number, h = 5): readonly Prop[] => [
  { box: { x, z, w: 0.3, d: 0.3 }, h: 1, color: '#3a2c20', shape: 'cylinder', roughness: 0.9, solid: true },
  { box: { x, z, w: 1.9, d: 1.9 }, h: h - 0.7, y: 0.7, color: spruceGreen, shape: 'cone', roughness: 0.86 },
]

// Snow banked up round a set: as far as Wade can go, so Tolliver's door and walls are never in reach.
const banks = (x: number): readonly Prop[] => [
  { box: { x, z: -SET_D / 2 + 0.5, w: 2 * SET_HALF, d: 1 }, h: 0.8, color: berm, roughness: 0.9, solid: true },
  { box: { x, z: 4.5, w: 2 * SET_HALF, d: 0.8 }, h: 0.6, color: berm, roughness: 0.9, solid: true },
  { box: { x: x - SET_HALF, z: 0, w: 0.8, d: SET_D }, h: 0.8, color: berm, roughness: 0.9, solid: true },
  { box: { x: x + SET_HALF, z: 0, w: 0.8, d: SET_D }, h: 0.8, color: berm, roughness: 0.9, solid: true },
]

const streetlight = (x: number, z: number): readonly Prop[] => [
  { box: { x, z, w: 0.24, d: 0.24 }, h: 0.36, color: iron, shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
  { box: { x, z, w: 0.14, d: 0.14 }, h: LAMP_HEAD, color: '#3a3c3e', shape: 'cylinder', metalness: 0.5, roughness: 0.46, solid: true },
  { box: { x, z, w: 0.46, d: 0.36 }, h: 0.08, y: LAMP_HEAD + 0.18, color: iron, metalness: 0.5, roughness: 0.46 },
  {
    box: { x, z, w: 0.4, d: 0.3 },
    h: 0.18,
    y: LAMP_HEAD,
    color: '#ffd9a0',
    roughness: 0.4,
    glow: true,
    light: { color: '#ffcf86', intensity: 1.5, range: 14, offsetY: -0.25 },
  },
]

const OFFICE_X = -40
const HOUSE_X = 0
const CABIN_X = 40

// The streetlight Wade has yet to walk under, up by the office; lighting.ts lights it.
export const LAMP_AT = vec(OFFICE_X - 0.4, 3.2)
export const LAMP_HEAD = 4.4

// Cushman Street, short of the office: storefronts down the east walk with a doorway in them, the office's front dark
// past the bank at the end.
const officeSet: readonly Prop[] = [
  ...banks(OFFICE_X),
  // Cleared concrete roadbed on the west and concrete sidewalk apron along the east storefronts (non-overlapping).
  {
    box: { x: OFFICE_X - 3, z: 0, w: 5, d: SET_D },
    h: 0.02,
    color: '#8b9096',
    texture: CONCRETE_TEX,
    tile: [2, 7],
    roughness: 0.88,
    flat: true,
  },
  {
    box: { x: OFFICE_X + 1.85, z: 0, w: 2.3, d: SET_D - 1.2 },
    h: 0.02,
    color: '#95989c',
    texture: CONCRETE_TEX,
    tile: [1, 7],
    roughness: 0.86,
    flat: true,
  },
  // East storefronts: north masonry block, south timber-clad storefront, recessed dark doorway between them.
  {
    box: { x: OFFICE_X + 5, z: -4.6, w: 4, d: 8.2 },
    h: 5,
    color: '#7e7368',
    texture: GRANITE_TEX,
    tile: [3, 2],
    roughness: 0.86,
    solid: true,
    occludes: true,
  },
  { box: { x: OFFICE_X + 5, z: -4.6, w: 4.16, d: 8.36 }, h: 0.2, y: 5.0, color: berm, roughness: 0.9 },
  // Proud storefront display window trim and dark glass on the north facade (x = OFFICE_X + 2.96, proud of +3.0).
  { box: { x: OFFICE_X + 2.96, z: -4.6, w: 0.08, d: 3.4 }, h: 0.1, y: 0.92, color: trimDark, roughness: 0.78 },
  { box: { x: OFFICE_X + 2.96, z: -4.6, w: 0.08, d: 3.4 }, h: 0.1, y: 2.52, color: trimDark, roughness: 0.78 },
  { box: { x: OFFICE_X + 2.97, z: -4.6, w: 0.04, d: 3.2 }, h: 1.5, y: 1.02, color: '#272c32', roughness: 0.42 },
  {
    box: { x: OFFICE_X + 5, z: 3, w: 4, d: 4 },
    h: 5,
    color: '#666b70',
    texture: PLANK_TEX,
    tile: [2, 2],
    roughness: 0.84,
    solid: true,
    occludes: true,
  },
  { box: { x: OFFICE_X + 5, z: 3, w: 4.16, d: 4.16 }, h: 0.2, y: 5.0, color: berm, roughness: 0.9 },
  { box: { x: OFFICE_X + 5.6, z: 0.25, w: 2.8, d: 1.5 }, h: 5, color: night, roughness: 0.88, solid: true, occludes: true },
  // Tolliver's office across the south bank: masonry facade, snow parapet, timber door, frosted window with warm spill.
  {
    box: { x: OFFICE_X + 1.5, z: 7.4, w: 7, d: 3 },
    h: 3.6,
    color: '#7c6e60',
    texture: GRANITE_TEX,
    tile: [3, 2],
    roughness: 0.86,
    solid: true,
    occludes: true,
  },
  { box: { x: OFFICE_X + 1.5, z: 7.4, w: 7.24, d: 3.24 }, h: 0.24, y: 3.6, color: berm, roughness: 0.9 },
  {
    box: { x: OFFICE_X + 0.4, z: 5.86, w: 1.6, d: 0.1 },
    h: 1.2,
    y: 1.0,
    color: '#c8b48c',
    roughness: 0.44,
    glow: true,
    light: { color: '#ffd29a', intensity: 0.85, range: 7.5, offsetY: 0.4 },
  },
  // Proud window sill, lintel, and muntin cross on Tolliver's office window.
  { box: { x: OFFICE_X + 0.4, z: 5.83, w: 1.74, d: 0.12 }, h: 0.08, y: 0.92, color: trimDark, roughness: 0.78 },
  { box: { x: OFFICE_X + 0.4, z: 5.83, w: 1.74, d: 0.08 }, h: 0.08, y: 2.2, color: trimDark, roughness: 0.78 },
  { box: { x: OFFICE_X + 0.4, z: 5.8, w: 0.05, d: 0.04 }, h: 1.2, y: 1.0, color: trimDark, roughness: 0.78 },
  { box: { x: OFFICE_X + 0.4, z: 5.8, w: 1.6, d: 0.04 }, h: 0.05, y: 1.58, color: trimDark, roughness: 0.78 },
  {
    box: { x: OFFICE_X + 2.4, z: 5.86, w: 0.9, d: 0.1 },
    h: 2.1,
    color: '#3a3028',
    texture: PLANK_TEX,
    tile: [1, 2],
    roughness: 0.8,
  },
  { box: { x: OFFICE_X + 2.4, z: 5.83, w: 1.02, d: 0.08 }, h: 0.08, y: 2.1, color: trimDark, roughness: 0.78 },
  ...streetlight(LAMP_AT.x, LAMP_AT.z),
]

// Tolliver's house: Wade behind the spruce at the edge of the lot, the house dark across it, the streetlight up the road.
const houseSet: readonly Prop[] = [
  ...banks(HOUSE_X),
  ...spruce(HOUSE_X + 0.3, 1.3, 5.5),
  ...spruce(HOUSE_X - 4.6, 2.4),
  {
    box: { x: HOUSE_X, z: 7.2, w: 9, d: 3.2 },
    h: 3.2,
    color: '#827c74',
    texture: PLANK_TEX,
    tile: [4, 2],
    roughness: 0.84,
    solid: true,
    occludes: true,
  },
  { box: { x: HOUSE_X, z: 7.2, w: 9.6, d: 3.8 }, h: 0.35, y: 3.2, color: berm, roughness: 0.9 },
  {
    box: { x: HOUSE_X + 1, z: 5.55, w: 0.95, d: 0.1 },
    h: 2.1,
    color: '#3a3028',
    texture: PLANK_TEX,
    tile: [1, 2],
    roughness: 0.8,
  },
  ...[-2.4, 3.2].flatMap((dx): readonly Prop[] => [
    { box: { x: HOUSE_X + dx, z: 5.55, w: 1.4, d: 0.1 }, h: 1, y: 1.1, color: night, roughness: 0.44 },
    { box: { x: HOUSE_X + dx, z: 5.52, w: 1.52, d: 0.1 }, h: 0.07, y: 1.03, color: trimDark, roughness: 0.78 },
  ]),
  ...streetlight(HOUSE_X + 5.6, -5.5),
]

const can = (x: number, z: number): Prop => ({
  box: { x, z, w: 0.24, d: 0.24 },
  h: 0.36,
  color: '#8a2e22',
  metalness: 0.35,
  roughness: 0.46,
  solid: true,
})

// The cabin road: the borrowed truck stalled in the ruts with the second can by it, the first can set down where Wade
// is, the cabin dark at the end between the spruce.
const cabinSet: readonly Prop[] = [
  ...banks(CABIN_X),
  ...[-0.8, 0.8].map((dx): Prop => ({ box: { x: CABIN_X + dx, z: 0, w: 0.35, d: SET_D - 2 }, h: 0.02, color: '#aeb6bc', roughness: 0.88, flat: true })),
  ...placeVehicle(
    pickup1967({ paint: '#46584f', length: 4.4, width: 1.9, solid: true, snowCap: true, load: 'tarp' }),
    vec(CABIN_X, -5.6),
    'south',
  ),
  can(CABIN_X + 1.4, -4.4),
  can(CABIN_X - 0.6, -1.8),
  ...[[-3.4, -3], [-4.2, 0.6], [-3, 3], [3.6, -2.2], [4.4, 1.4], [3, 3.2]].flatMap(([dx, z]) => spruce(CABIN_X + dx!, z!)),
  {
    box: { x: CABIN_X, z: 7, w: 5, d: 3 },
    h: 2.4,
    color: '#6b543c',
    texture: TIMBER_TEX,
    tile: [3, 2],
    roughness: 0.88,
    solid: true,
    occludes: true,
  },
  { box: { x: CABIN_X, z: 7, w: 5.6, d: 3.6 }, h: 0.4, y: 2.4, color: berm, roughness: 0.9 },
  { box: { x: CABIN_X + 0.9, z: 5.46, w: 0.88, d: 0.08 }, h: 1.95, color: '#3a2c20', texture: PLANK_TEX, tile: [1, 2], roughness: 0.82 },
  { box: { x: CABIN_X - 0.95, z: 5.46, w: 1.0, d: 0.08 }, h: 0.82, y: 0.95, color: '#2b323a', roughness: 0.46 },
]

// Between the sets, dark timber: no set is seen from another.
const between: readonly Prop[] = [-20, 20].map((x) => ({
  box: { x, z: 0, w: 18, d: SET_D + 6 },
  h: 9,
  color: spruceGreen,
  roughness: 0.9,
  solid: true,
  occludes: true,
}))

type Interception = 'tolliversOffice' | 'tolliversCabin' | 'tolliversHouse'

// Where Wade is when she stops him, and where she steps out of the dark, by the story's place.
const stops: Readonly<Record<Interception, Readonly<{ wade: Vec; lucy: Vec }>>> = {
  tolliversOffice: { wade: vec(OFFICE_X + 1.2, -3.2), lucy: vec(OFFICE_X + 2.2, 0.3) },
  tolliversCabin: { wade: vec(CABIN_X, -2.2), lucy: vec(CABIN_X + 0.8, 1.2) },
  tolliversHouse: { wade: vec(HOUSE_X, -0.8), lucy: vec(HOUSE_X - 2.4, -1.6) },
}

const HEAR_HER = 'Hear Lucy out'

const intercepted = Object.entries(stops) as readonly (readonly [Interception, (typeof stops)[Interception]])[]

const interceptions = Object.fromEntries(
  intercepted.map(([where, { wade, lucy }]): [Interception, Entry] => [
    where,
    { at: wade, facing: angleTo(wade, lucy), spot: { id: `lucy:${where}`, x: lucy.x, z: lucy.z, r: 1.8, prompt: HEAR_HER } },
  ]),
) as Readonly<Record<Interception, Entry>>

const lucys: readonly Figure[] = intercepted.map(([where, { wade, lucy }]) => ({
  id: `lucy:${where}`,
  cast: 'lucy',
  at: lucy,
  facing: angleTo(lucy, wade),
  height: 1.66,
  activity: 'stand',
}))

// Grounded wooden crate beside Lucy in each outdoor interception set, with the folder resting flush on top.
const CRATE_H = 0.62
const folderStands: Readonly<Record<Interception, Vec>> = {
  tolliversOffice: vec(OFFICE_X + 2.65, 0.05),
  tolliversCabin: vec(CABIN_X + 1.35, 1.05),
  tolliversHouse: vec(HOUSE_X - 2.4, -2.15),
}

const groundedFolders: readonly Prop[] = intercepted.flatMap(([where]) => {
  const at = folderStands[where]
  return [
    {
      box: { x: at.x, z: at.z, w: 0.54, d: 0.44 },
      h: CRATE_H,
      color: '#73583c',
      texture: WOOD_TEX,
      tile: [1, 1],
      roughness: 0.84,
      solid: true,
    },
    ...folderAt(at, CRATE_H),
  ]
})

// The confession's scenes the story sets at these places.
const confessionsAt = (here: (p: Place) => boolean): readonly SceneId[] =>
  confessionScenes.filter((scene) => {
    const p = place({ ...initialState, scene })
    return p !== undefined && here(p)
  })

const TOLLIVERS_CHOICES: Readonly<Record<Interception, readonly Interactable[]>> = {
  tolliversOffice: [
    { id: 'folder:tolliversOffice', x: OFFICE_X + 2.2, z: 0.3, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversOffice', x: OFFICE_X + 3.8, z: -0.8, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversOffice', x: OFFICE_X - 0.8, z: -4.4, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversOffice', x: OFFICE_X + 2.6, z: -4.4, r: 1.8, note: 'turn' },
  ],
  tolliversCabin: [
    { id: 'folder:tolliversCabin', x: CABIN_X + 0.8, z: 1.2, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversCabin', x: CABIN_X + 2.4, z: 0.0, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversCabin', x: CABIN_X - 1.8, z: -3.6, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversCabin', x: CABIN_X + 1.8, z: -3.6, r: 1.8, note: 'turn' },
  ],
  tolliversHouse: [
    { id: 'folder:tolliversHouse', x: HOUSE_X - 2.4, z: -1.6, r: 1.8, prompt: 'Look through the folder' },
    { id: 'stay:tolliversHouse', x: HOUSE_X - 1.6, z: 0.4, r: 1.8, note: 'stay' },
    { id: 'walk:tolliversHouse', x: HOUSE_X + 1.4, z: -3.0, r: 1.8, note: 'walk' },
    { id: 'turn:tolliversHouse', x: HOUSE_X - 1.8, z: -3.8, r: 1.8, note: 'turn' },
  ],
}

export const tollivers: Space = {
  id: 'tollivers',
  act: WINTER,
  scenes: confessionsAt((p) => p in stops),
  name: "Outside Tolliver's",
  interior: false,
  size: { w: 100, d: SET_D + 6 },
  ground: snow,
  spawn: stops.tolliversOffice.wade,
  props: [...officeSet, ...houseSet, ...cabinSet, ...between, ...groundedFolders],
  figures: lucys,
  spots: [...Object.values(interceptions).map((e) => e.spot), ...Object.values(TOLLIVERS_CHOICES).flat()],
}

// --- Her kitchen, one in the morning ---

const KITCHEN_SPOT: Interactable = { id: 'lucy', x: TABLE_AT.x, z: TABLE_AT.z, r: 1.6, prompt: HEAR_HER }
const KITCHEN_CHOICES: readonly Interactable[] = [
  { id: 'folder:lucysKitchen', x: TABLE_AT.x, z: TABLE_AT.z, r: 1.6, prompt: 'Look through the folder' },
  { id: 'stay:lucysKitchen', x: 0.6, z: -0.8, r: 1.6, note: 'stay' },
  { id: 'walk:lucysKitchen', x: -1.2, z: -1.0, r: 1.6, note: 'walk' },
  { id: 'turn:lucysKitchen', x: -1.4, z: 0.8, r: 1.6, note: 'turn' },
]

// The room from the fall (kitchen.ts) with frosted winter windowpanes and curtains, and the folder on the table.
export const winterKitchen: Space = {
  ...kitchen,
  id: 'winterKitchen',
  act: WINTER,
  scenes: confessionsAt((p) => p === 'lucysKitchen'),
  props: [...kitchenProps(true), ...folderAt(vec(TABLE_AT.x + 0.42, TABLE_AT.z + 0.1), 0.75)],
  spots: [KITCHEN_SPOT, ...KITCHEN_CHOICES],
}

// --- Walked away: his room on the base, four in the morning ---

const room = spawnAt('eielsonBarracks')

// His bunk, the one with the footlocker at its foot (eielson.ts).
const BUNK_SPOT: Interactable = { id: 'bunk', x: 83.2, z: -49, r: 1.5, prompt: 'Lie down' }

// Cast-iron steam radiator aligned along either x or z (clear of walls and cutscene sightlines).
const radiator = (x: number, z: number, along: 'x' | 'z', baseY: number): readonly Prop[] => {
  const fins = 6
  const step = 0.12
  const span = (fins - 1) * step
  const body = (off: number, w: number, d: number, y: number, h: number): Prop => ({
    box: along === 'x' ? { x: x + off, z, w, d } : { x, z: z + off, w: d, d: w },
    h,
    y,
    color: '#6f726e',
    metalness: 0.48,
    roughness: 0.52,
  })
  return [
    body(0, span + 0.1, 0.2, baseY + 0.04, 0.06),
    body(0, span + 0.1, 0.18, baseY + 0.56, 0.05),
    ...Array.from({ length: fins }, (_, i) => body(-span / 2 + i * step, 0.05, 0.22, baseY + 0.06, 0.52)),
    {
      box: along === 'x' ? { x: x + span / 2 + 0.09, z, w: 0.05, d: 0.05 } : { x, z: z + span / 2 + 0.09, w: 0.05, d: 0.05 },
      h: 0.22,
      y: baseY,
      color: iron,
      shape: 'cylinder',
      metalness: 0.52,
      roughness: 0.46,
    },
    {
      box: along === 'x' ? { x: x + span / 2 + 0.09, z, w: 0.09, d: 0.09 } : { x, z: z + span / 2 + 0.09, w: 0.09, d: 0.09 },
      h: 0.03,
      y: baseY + 0.22,
      color: brass,
      shape: 'cylinder',
      metalness: 0.62,
      roughness: 0.4,
    },
  ]
}

// Overhead enameled ceiling pendant with warm practical PropLight, mounted high clear of camera rays.
const ceilingPendant = (x: number, z: number, ceilingY: number, color: string, intensity: number, range: number): readonly Prop[] => [
  { box: { x, z, w: 0.18, d: 0.18 }, h: 0.06, y: ceilingY - 0.06, color: iron, shape: 'cylinder', metalness: 0.5, roughness: 0.48 },
  { box: { x, z, w: 0.03, d: 0.03 }, h: 0.26, y: ceilingY - 0.32, color: iron, shape: 'cylinder', metalness: 0.5, roughness: 0.46 },
  { box: { x, z, w: 0.34, d: 0.34 }, h: 0.12, y: ceilingY - 0.42, color: '#39423a', shape: 'cone', metalness: 0.3, roughness: 0.44 },
  {
    box: { x, z, w: 0.14, d: 0.14 },
    h: 0.1,
    y: ceilingY - 0.48,
    color: '#ffe0a8',
    shape: 'cylinder',
    roughness: 0.4,
    glow: true,
    light: { color, intensity, range, offsetY: -0.2 },
  },
]

const BF = EIELSON_FLOOR
const BF_TOP = BF + 0.02

// Strip the bare placeholder furniture strictly inside Wade's room so PBR replacements never Z-fight with them.
const inWadesRoom = (p: Prop): boolean =>
  !p.deck && p.box.x > 82.12 && p.box.x < 89.9 && p.box.z > -53.88 && p.box.z < -46.12

const ironBunk = (zCenter: number): readonly Prop[] => [
  // Solid wool mattress + steel spring frame preserving the original [82.2..83.2] collision footprint.
  { box: { x: 82.7, z: zCenter, w: 1.0, d: 2.0 }, h: 0.24, y: BF + 0.36, color: '#53626f', roughness: 0.92, solid: true },
  { box: { x: 82.7, z: zCenter, w: 1.02, d: 2.02 }, h: 0.06, y: BF + 0.3, color: iron, metalness: 0.5, roughness: 0.46 },
  // Four iron corner legs.
  ...[[-0.46, -0.96], [0.46, -0.96], [-0.46, 0.96], [0.46, 0.96]].map(([dx, dz]): Prop => ({
    box: { x: 82.7 + dx!, z: zCenter + dz!, w: 0.05, d: 0.05 },
    h: 0.32,
    y: BF_TOP,
    color: iron,
    shape: 'cylinder',
    metalness: 0.5,
    roughness: 0.44,
  })),
  // Proud iron headboard (north) and footboard (south), offset >= 0.015 m past mattress ends.
  { box: { x: 82.7, z: zCenter - 1.02, w: 1.02, d: 0.04 }, h: 0.86, y: BF_TOP, color: iron, metalness: 0.5, roughness: 0.44 },
  { box: { x: 82.7, z: zCenter + 1.02, w: 1.02, d: 0.04 }, h: 0.68, y: BF_TOP, color: iron, metalness: 0.5, roughness: 0.44 },
  // Folded cream pillow resting proud on the mattress.
  { box: { x: 82.7, z: zCenter - 0.68, w: 0.64, d: 0.34 }, h: 0.1, y: BF + 0.605, color: '#dcd5c4', roughness: 0.9 },
]

const barracksLocker = (x: number): readonly Prop[] => [
  { box: { x, z: -46.45, w: 1.6, d: 0.5 }, h: 1.9, y: BF, color: '#4d5848', metalness: 0.35, roughness: 0.52, solid: true },
  // Proud twin door panels, louver vents, and brass handles on the north face (z = -46.715, proud of -46.7).
  ...[-0.38, 0.38].flatMap((dx): readonly Prop[] => [
    { box: { x: x + dx, z: -46.715, w: 0.72, d: 0.03 }, h: 1.76, y: BF + 0.07, color: '#586452', metalness: 0.35, roughness: 0.5 },
    { box: { x: x + dx, z: -46.735, w: 0.46, d: 0.02 }, h: 0.08, y: BF + 1.62, color: '#343b31', metalness: 0.4, roughness: 0.5 },
    { box: { x: x + dx + (dx < 0 ? 0.28 : -0.28), z: -46.74, w: 0.04, d: 0.03 }, h: 0.12, y: BF + 1.0, color: brass, metalness: 0.6, roughness: 0.4 },
  ]),
]

const barracksRoomProps: readonly Prop[] = [
  // Wood plank floor overlay on the dorm deck (non-coplanar: y = BF + 0.008, top = BF + 0.02, flat: true).
  {
    box: { x: 86, z: -50, w: 7.72, d: 7.72 },
    h: 0.012,
    y: BF + 0.008,
    color: '#886c4c',
    texture: WOOD_TEX,
    tile: [4, 4],
    roughness: 0.78,
    flat: true,
  },
  // Interior wall cladding proud of the dorm structural walls (leaving doorway x = 85.4..86.6 at z = -54 clear).
  { box: { x: 82.125, z: -50, w: 0.03, d: 7.72 }, h: 2.68, y: BF_TOP, color: '#9c9c90', texture: GRANITE_TEX, tile: [3, 1.5], roughness: 0.86 },
  { box: { x: 89.875, z: -50, w: 0.03, d: 7.72 }, h: 2.68, y: BF_TOP, color: '#9c9c90', texture: GRANITE_TEX, tile: [3, 1.5], roughness: 0.86 },
  { box: { x: 86, z: -46.125, w: 7.72, d: 0.03 }, h: 2.68, y: BF_TOP, color: '#8f8978', texture: PLANK_TEX, tile: [3, 1.5], roughness: 0.84 },
  { box: { x: 83.75, z: -53.875, w: 3.22, d: 0.03 }, h: 2.68, y: BF_TOP, color: '#8f8978', texture: PLANK_TEX, tile: [2, 1.5], roughness: 0.84 },
  { box: { x: 88.25, z: -53.875, w: 3.22, d: 0.03 }, h: 2.68, y: BF_TOP, color: '#8f8978', texture: PLANK_TEX, tile: [2, 1.5], roughness: 0.84 },
  // Two iron bunks on the west wall.
  ...ironBunk(-52.4),
  ...ironBunk(-47.6),
  // Footlocker at the foot of Wade's bunk, with proud lid and brass clasps.
  { box: { x: 83.8, z: -48.0, w: 0.8, d: 0.6 }, h: 0.41, y: BF, color: '#586048', texture: WOOD_TEX, tile: [1, 1], roughness: 0.78, solid: true },
  { box: { x: 83.8, z: -48.0, w: 0.83, d: 0.63 }, h: 0.045, y: BF + 0.41, color: '#4c543e', roughness: 0.74 },
  ...[-0.18, 0.18].map((dz): Prop => ({
    box: { x: 84.22, z: -48.0 + dz, w: 0.02, d: 0.06 },
    h: 0.08,
    y: BF + 0.36,
    color: brass,
    metalness: 0.6,
    roughness: 0.4,
  })),
  // Two steel wall lockers along the south wall.
  ...barracksLocker(85.0),
  ...barracksLocker(87.0),
  // Writing desk under the east frosted window, with proud top, notepad, and warm brass desk lamp.
  { box: { x: 89.2, z: -50.0, w: 1.0, d: 1.4 }, h: 0.72, y: BF, color: '#6b4d34', texture: WOOD_TEX, tile: [1, 2], roughness: 0.76, solid: true },
  { box: { x: 89.2, z: -50.0, w: 1.04, d: 1.44 }, h: 0.045, y: BF + 0.72, color: '#5c4028', roughness: 0.72 },
  { box: { x: 89.1, z: -50.25, w: 0.24, d: 0.32 }, h: 0.015, y: BF + 0.765, color: '#e4dbb6', roughness: 0.88 },
  { box: { x: 89.38, z: -49.55, w: 0.14, d: 0.14 }, h: 0.04, y: BF + 0.765, color: brass, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
  { box: { x: 89.38, z: -49.55, w: 0.03, d: 0.03 }, h: 0.3, y: BF + 0.805, color: brass, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
  {
    box: { x: 89.32, z: -49.55, w: 0.18, d: 0.18 },
    h: 0.11,
    y: BF + 1.08,
    color: '#ffe0a4',
    shape: 'cone',
    roughness: 0.42,
    glow: true,
    light: { color: '#ffd08e', intensity: 0.9, range: 6.5, offsetY: -0.05 },
  },
  // Frosted winter window on the east wall with proud timber frame and cross muntins.
  { box: { x: 89.84, z: -50.0, w: 0.05, d: 1.2 }, h: 1.0, y: BF + 1.0, color: '#9db2c4', roughness: 0.45, glow: true },
  { box: { x: 89.81, z: -50.0, w: 0.07, d: 1.32 }, h: 0.06, y: BF + 0.94, color: trimDark, roughness: 0.76 },
  { box: { x: 89.81, z: -50.0, w: 0.07, d: 1.32 }, h: 0.06, y: BF + 2.0, color: trimDark, roughness: 0.76 },
  { box: { x: 89.8, z: -50.0, w: 0.03, d: 1.2 }, h: 0.04, y: BF + 1.48, color: trimDark, roughness: 0.76 },
  { box: { x: 89.8, z: -50.0, w: 0.03, d: 0.04 }, h: 1.0, y: BF + 1.0, color: trimDark, roughness: 0.76 },
  // Cast-iron steam radiator along the east wall north of the desk (low, clear of cameras).
  ...radiator(89.64, -52.2, 'z', BF_TOP),
  // Warm overhead ceiling pendant (mounted flush under the DORM ceiling at y = 3.0).
  ...ceilingPendant(86.0, -50.0, 3.0, '#ffc982', 1.5, 11),
]

export const barracks: Space = {
  ...eielson,
  id: 'barracks',
  act: WINTER,
  place: 'eielsonBarracks',
  places: undefined,
  scenes: [afterConfessionScenes.walk],
  ground: snow,
  props: [...eielson.props.filter((p) => !inWadesRoom(p)), ...barracksRoomProps],
  figures: [],
  spots: [BUNK_SPOT],
}

// --- Turned on her: the Troopers' office, the next morning ---

const POST_W = 7
const POST_D = 6
const POST_FLOOR = 0.02
const DESK = vec(0, -0.8)

const POST_SPOT: Interactable = { id: 'barnette', x: DESK.x, z: DESK.z + 0.2, r: 1.7, prompt: 'Talk to Barnette' }

const postWall = (x: number, z: number, w: number, d: number): Prop => ({
  box: { x, z, w, d },
  h: 3.0,
  color: '#9a9a8c',
  texture: GRANITE_TEX,
  tile: [Math.max(1, Math.round(Math.max(w, d) / 2.2)), 1.5],
  roughness: 0.86,
  solid: true,
  occludes: true,
})

const postWainscot = (x: number, z: number, w: number, d: number): readonly Prop[] => [
  {
    box: { x, z, w, d },
    h: 0.98,
    y: POST_FLOOR,
    color: '#7a6044',
    texture: PLANK_TEX,
    tile: [Math.max(1, Math.round(Math.max(w, d) / 1.8)), 1],
    roughness: 0.84,
  },
  { box: { x, z, w: w + 0.015, d: d + 0.015 }, h: 0.045, y: POST_FLOOR + 0.98, color: trimDark, roughness: 0.76 },
]

export const post: Space = {
  id: 'post',
  act: WINTER,
  place: 'troopersPost',
  scenes: [afterConfessionScenes.turn],
  name: "The Troopers' office",
  interior: true,
  size: { w: POST_W, d: POST_D },
  ground: '#6b6455',
  // Far enough in from the south door that the arrival camera's arm stands in the office.
  spawn: vec(0.9, POST_D / 2 - 2.0),
  props: [
    // Wood plank floor (flat: true, top at POST_FLOOR = 0.02).
    {
      box: { x: 0, z: 0, w: POST_W - 0.22, d: POST_D - 0.22 },
      h: POST_FLOOR,
      color: '#7b6246',
      texture: WOOD_TEX,
      tile: [4, 3],
      roughness: 0.78,
      flat: true,
    },
    postWall(0, -POST_D / 2, POST_W, 0.2),
    postWall(0, POST_D / 2, POST_W, 0.2),
    postWall(-POST_W / 2, 0, 0.2, POST_D),
    postWall(POST_W / 2, 0, 0.2, POST_D),
    // Timber plank wainscot proud of the north, west, and east masonry walls.
    ...postWainscot(0, -POST_D / 2 + 0.125, POST_W - 0.24, 0.03),
    ...postWainscot(-POST_W / 2 + 0.125, 0, 0.03, POST_D - 0.24),
    ...postWainscot(POST_W / 2 - 0.125, 0, 0.03, POST_D - 0.24),
    // South planked door with proud casing and brass knob.
    {
      box: { x: 0.9, z: POST_D / 2 - 0.14, w: 0.95, d: 0.1 },
      h: 2.1,
      color: '#3a2e24',
      texture: PLANK_TEX,
      tile: [1, 2],
      roughness: 0.78,
    },
    { box: { x: 0.9, z: POST_D / 2 - 0.16, w: 1.08, d: 0.06 }, h: 0.08, y: 2.1, color: trimDark, roughness: 0.76 },
    { box: { x: 0.52, z: POST_D / 2 - 0.21, w: 0.06, d: 0.06 }, h: 0.06, y: 0.98, color: brass, shape: 'cylinder', metalness: 0.62, roughness: 0.4 },
    // Guard-house desk (top = 0.76 so folderAt(..., 0.76) rests flush), proud drawer pulls, clipboard, folder, telephone, and warm desk lamp.
    {
      box: { x: DESK.x, z: DESK.z, w: 1.7, d: 0.8 },
      h: 0.76,
      color: '#6b4930',
      texture: WOOD_TEX,
      tile: [2, 1],
      roughness: 0.76,
      solid: true,
    },
    ...[-0.55, 0.55].map((dx): Prop => ({
      box: { x: DESK.x + dx, z: DESK.z + 0.415, w: 0.18, d: 0.03 },
      h: 0.03,
      y: 0.56,
      color: brass,
      metalness: 0.58,
      roughness: 0.42,
    })),
    // Wooden clipboard with legal pad and metal clip.
    { box: { x: DESK.x - 0.15, z: DESK.z - 0.15, w: 0.24, d: 0.32 }, h: 0.012, y: 0.76, color: '#6b4d2e', roughness: 0.8 },
    { box: { x: DESK.x - 0.15, z: DESK.z - 0.14, w: 0.2, d: 0.27 }, h: 0.01, y: 0.772, color: '#e6dc9a', roughness: 0.88 },
    { box: { x: DESK.x - 0.15, z: DESK.z - 0.29, w: 0.1, d: 0.03 }, h: 0.015, y: 0.772, color: '#8f9498', metalness: 0.6, roughness: 0.42 },
    ...folderAt(vec(DESK.x + 0.3, DESK.z + 0.05), 0.76),
    // Black rotary desk telephone + handset resting proud on cradle.
    { box: { x: DESK.x - 0.65, z: DESK.z - 0.1, w: 0.22, d: 0.2 }, h: 0.12, y: 0.76, color: '#222426', roughness: 0.44 },
    { box: { x: DESK.x - 0.65, z: DESK.z - 0.1, w: 0.26, d: 0.06 }, h: 0.05, y: 0.88, color: '#1a1c1e', roughness: 0.42 },
    // Brass desk lamp on the west corner (clear of east-side cutscene camera).
    { box: { x: DESK.x - 0.68, z: DESK.z + 0.2, w: 0.14, d: 0.14 }, h: 0.04, y: 0.76, color: brass, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
    { box: { x: DESK.x - 0.68, z: DESK.z + 0.2, w: 0.03, d: 0.03 }, h: 0.28, y: 0.8, color: brass, shape: 'cylinder', metalness: 0.6, roughness: 0.42 },
    {
      box: { x: DESK.x - 0.64, z: DESK.z + 0.2, w: 0.2, d: 0.14 },
      h: 0.09,
      y: 1.07,
      color: '#ffe0a4',
      roughness: 0.4,
      glow: true,
      light: { color: '#ffd38e', intensity: 0.95, range: 6.5, offsetY: -0.05 },
    },
    // Visitor chair across from Barnette (preserves exact solid seat collision footprint).
    { box: { x: DESK.x - 0.7, z: DESK.z + 1, w: 0.45, d: 0.45 }, h: 0.05, y: 0.41, color: '#583b26', roughness: 0.74, solid: true },
    ...[[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].map(([dx, dz]): Prop => ({
      box: { x: DESK.x - 0.7 + dx!, z: DESK.z + 1 + dz!, w: 0.04, d: 0.04 },
      h: 0.39,
      y: POST_FLOOR,
      color: trimDark,
      roughness: 0.76,
    })),
    { box: { x: DESK.x - 0.7, z: DESK.z + 1.2, w: 0.45, d: 0.045 }, h: 0.44, y: 0.46, color: '#583b26', roughness: 0.74 },
    // Steel evidence locker on the east wall with proud door face, louvers, and padlock.
    { box: { x: POST_W / 2 - 0.45, z: -1.9, w: 0.7, d: 1.4 }, h: 2, color: '#4f5a4a', metalness: 0.35, roughness: 0.52, solid: true, occludes: true },
    { box: { x: POST_W / 2 - 0.815, z: -1.9, w: 0.03, d: 1.26 }, h: 1.84, y: 0.08, color: '#5a6654', metalness: 0.35, roughness: 0.5 },
    { box: { x: POST_W / 2 - 0.84, z: -1.55, w: 0.03, d: 0.06 }, h: 0.12, y: 1.02, color: brass, metalness: 0.6, roughness: 0.4 },
    // Steel filing cabinets on the west wall with proud drawer faces and pulls.
    { box: { x: -POST_W / 2 + 0.4, z: -1.6, w: 0.6, d: 1.5 }, h: 1.35, color: '#5e6264', metalness: 0.35, roughness: 0.5, solid: true },
    ...[0.16, 0.5, 0.84, 1.12].map((dy): Prop => ({
      box: { x: -POST_W / 2 + 0.715, z: -1.6, w: 0.03, d: 1.36 },
      h: 0.24,
      y: dy,
      color: '#696e70',
      metalness: 0.35,
      roughness: 0.48,
    })),
    // Wall-mounted dispatch radio / phone box on the west wall with antenna and amber pilot indicator.
    { box: { x: -POST_W / 2 + 0.24, z: 0.2, w: 0.2, d: 0.48 }, h: 0.36, y: 1.18, color: '#3b4042', metalness: 0.4, roughness: 0.48 },
    { box: { x: -POST_W / 2 + 0.355, z: 0.2, w: 0.02, d: 0.24 }, h: 0.18, y: 1.27, color: '#272a2c', metalness: 0.45, roughness: 0.5 },
    { box: { x: -POST_W / 2 + 0.355, z: 0.36, w: 0.02, d: 0.04 }, h: 0.04, y: 1.44, color: '#ffae42', roughness: 0.42, glow: true },
    { box: { x: -POST_W / 2 + 0.24, z: 0.02, w: 0.02, d: 0.02 }, h: 0.55, y: 1.54, color: '#8f9498', shape: 'cylinder', metalness: 0.6, roughness: 0.4 },
    // Frosted winter window on the north wall with proud sill, frame, and muntins.
    { box: { x: -1.4, z: -POST_D / 2 + 0.135, w: 1.3, d: 0.05 }, h: 1, y: 1.1, color: '#8fa0bd', roughness: 0.45, glow: true },
    { box: { x: -1.4, z: -POST_D / 2 + 0.16, w: 1.42, d: 0.08 }, h: 0.06, y: 1.04, color: trimDark, roughness: 0.76 },
    { box: { x: -1.4, z: -POST_D / 2 + 0.16, w: 1.42, d: 0.06 }, h: 0.06, y: 2.1, color: trimDark, roughness: 0.76 },
    { box: { x: -1.4, z: -POST_D / 2 + 0.175, w: 1.3, d: 0.03 }, h: 0.04, y: 1.58, color: trimDark, roughness: 0.76 },
    { box: { x: -1.4, z: -POST_D / 2 + 0.175, w: 0.04, d: 0.03 }, h: 1.0, y: 1.1, color: trimDark, roughness: 0.76 },
    // Cast-iron steam radiator beneath the north frosted window.
    ...radiator(-1.4, -POST_D / 2 + 0.3, 'x', POST_FLOOR),
    // Warm overhead ceiling pendant over Barnette's desk (mounted flush under ceilings.post at y = 3.0).
    ...ceilingPendant(0, -0.4, 3.0, '#ffe0a8', 1.35, 10),
  ],
  figures: [{ id: 'barnette', cast: 'barnette', at: vec(DESK.x, DESK.z - 0.9), facing: 0, height: 1.82, activity: 'stand' }],
  spots: [POST_SPOT],
}

// --- What the spots do ---

export const confessionSpaces: Readonly<Record<ConfessionSpace, Space>> = { tollivers, winterKitchen, barracks, post }

export const isConfessionSpace = (id: string): id is ConfessionSpace => id in confessionSpaces

type Staged = Interception | 'lucysKitchen' | 'eielsonBarracks' | 'troopersPost'

// Each place's way in: where Wade stands, which way he faces, and the one spot that opens the scene's menu.
const entries: Readonly<Record<Staged, Entry>> = {
  ...interceptions,
  lucysKitchen: { at: KITCHEN_DOOR, facing: KITCHEN_FACING, spot: KITCHEN_SPOT },
  eielsonBarracks: { at: vec(room.x, room.z), facing: yawOf(vec(-1, 0)), spot: BUNK_SPOT },
  troopersPost: { at: post.spawn, facing: Math.PI, spot: POST_SPOT },
}

const staged: readonly SceneId[] = Object.values(confessionSpaces).flatMap((s) => s.scenes ?? [])

export const confessionEntry = (s: State): Entry | undefined => {
  const p = place(s)
  return p && staged.includes(s.scene) ? (entries as Partial<Record<Place, Entry>>)[p] : undefined
}

export const isFolderSpot = (id: string): boolean => id.startsWith('folder:')

export const confessionSpot = (s: State, id: string, staged?: string): boolean => {
  const p = place(s)
  if (staged === 'a3_confession_office' && p === 'tolliversOffice') return TOLLIVERS_CHOICES.tolliversOffice.some((c) => c.id === id)
  if (staged === 'a3_confession_cabin' && p === 'tolliversCabin') return TOLLIVERS_CHOICES.tolliversCabin.some((c) => c.id === id)
  if (staged === 'a3_confession_house' && p === 'tolliversHouse') return TOLLIVERS_CHOICES.tolliversHouse.some((c) => c.id === id)
  if (staged === 'a3_confession_kitchen' && p === 'lucysKitchen') return KITCHEN_CHOICES.some((c) => c.id === id)
  return confessionEntry(s)?.spot.id === id
}

// Decision 5 is being asked: Lucy has the folder out, and there is no stepping back from it.
export const confessing = (s: State): boolean => (confessionScenes as readonly SceneId[]).includes(s.scene)
